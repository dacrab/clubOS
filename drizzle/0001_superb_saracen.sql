CREATE EXTENSION IF NOT EXISTS pg_trgm;--> statement-breakpoint
DROP INDEX "categories_parent_idx";--> statement-breakpoint
CREATE INDEX "bookings_created_by_idx" ON "bookings" USING btree ("created_by");--> statement-breakpoint
CREATE INDEX "orders_created_by_idx" ON "orders" USING btree ("created_by");--> statement-breakpoint
CREATE INDEX "products_low_stock_idx" ON "products" USING btree ("facility_id","stock_quantity") WHERE track_inventory = true;--> statement-breakpoint
CREATE INDEX "products_name_trgm_idx" ON "products" USING gin ("name" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "register_sessions_opened_by_idx" ON "register_sessions" USING btree ("opened_by");--> statement-breakpoint
CREATE INDEX "register_sessions_closed_by_idx" ON "register_sessions" USING btree ("closed_by");--> statement-breakpoint
ALTER TABLE "products" DROP COLUMN "search_vector";--> statement-breakpoint
CREATE OR REPLACE FUNCTION unlink_category_children()
RETURNS TRIGGER AS $$
BEGIN
	UPDATE products SET category_id = NULL
	WHERE facility_id = OLD.facility_id AND category_id = OLD.id;
	UPDATE categories SET parent_id = NULL
	WHERE facility_id = OLD.facility_id AND parent_id = OLD.id;
	RETURN OLD;
END;
$$ LANGUAGE plpgsql;--> statement-breakpoint
DROP TRIGGER IF EXISTS categories_unlink_children ON categories;--> statement-breakpoint
CREATE TRIGGER categories_unlink_children BEFORE DELETE ON categories FOR EACH ROW EXECUTE FUNCTION unlink_category_children();--> statement-breakpoint
CREATE OR REPLACE FUNCTION calculate_register_session_close()
RETURNS TRIGGER AS $$
BEGIN
	IF NEW.closed_at IS NOT NULL AND OLD.closed_at IS NULL THEN
		NEW.expected_cash := NEW.opening_cash + COALESCE((
			SELECT SUM(total_amount) FROM orders
			WHERE session_id = NEW.id AND facility_id = NEW.facility_id
		), 0);
	END IF;
	RETURN NEW;
END;
$$ LANGUAGE plpgsql;--> statement-breakpoint
DROP TRIGGER IF EXISTS register_sessions_calculate_close ON register_sessions;--> statement-breakpoint
CREATE TRIGGER register_sessions_calculate_close BEFORE UPDATE ON register_sessions FOR EACH ROW EXECUTE FUNCTION calculate_register_session_close();--> statement-breakpoint
CREATE OR REPLACE FUNCTION recalc_order_totals()
RETURNS TRIGGER AS $$
DECLARE
	v_order_id uuid;
	v_subtotal numeric(10,2);
	v_coupon_count integer;
	v_coupon_value numeric(10,2);
	v_discount numeric(10,2);
BEGIN
	IF TG_OP = 'DELETE' THEN
		v_order_id := OLD.order_id;
	ELSE
		v_order_id := NEW.order_id;
	END IF;

	SELECT o.coupon_count,
		COALESCE((t.settings->>'coupons_value')::numeric(10,2), 2)
	INTO v_coupon_count, v_coupon_value
	FROM orders o
	JOIN facilities f ON f.id = o.facility_id
	JOIN tenants t ON t.id = f.tenant_id
	WHERE o.id = v_order_id;
	IF NOT FOUND THEN
		RETURN NULL;
	END IF;

	SELECT COALESCE(SUM(line_total), 0)::numeric(10,2)
	INTO v_subtotal
	FROM order_items
	WHERE order_id = v_order_id AND NOT is_deleted;

	v_discount := round(v_coupon_count * v_coupon_value, 2);
	UPDATE orders
	SET subtotal = v_subtotal,
		discount_amount = v_discount,
		total_amount = GREATEST(v_subtotal - v_discount, 0)
	WHERE id = v_order_id;
	RETURN NULL;
END;
$$ LANGUAGE plpgsql;--> statement-breakpoint
DROP TRIGGER IF EXISTS order_items_recalc_order_totals ON order_items;--> statement-breakpoint
CREATE TRIGGER order_items_recalc_order_totals AFTER INSERT OR UPDATE OR DELETE ON order_items FOR EACH ROW EXECUTE FUNCTION recalc_order_totals();--> statement-breakpoint
CREATE OR REPLACE FUNCTION create_order(
	p_facility_id uuid,
	p_session_id uuid,
	p_created_by text,
	p_items jsonb,
	p_coupon_count integer DEFAULT 0
) RETURNS uuid AS $$
DECLARE
	v_order_id uuid;
	v_inserted integer;
	v_expected integer;
BEGIN
	IF p_coupon_count IS NULL OR p_coupon_count < 0 THEN
		RAISE EXCEPTION 'Invalid coupon count' USING ERRCODE = '22023';
	END IF;
	IF NOT EXISTS (
		SELECT 1 FROM register_sessions
		WHERE id = p_session_id AND facility_id = p_facility_id AND closed_at IS NULL
	) THEN
		RAISE EXCEPTION 'Invalid register session' USING ERRCODE = '22023';
	END IF;
	IF jsonb_typeof(p_items) IS DISTINCT FROM 'array' OR jsonb_array_length(p_items) = 0 THEN
		RAISE EXCEPTION 'No items' USING ERRCODE = '22023';
	END IF;
	IF EXISTS (
		SELECT 1 FROM jsonb_to_recordset(p_items) AS x("productId" uuid, quantity integer, "isTreat" boolean)
		WHERE x.quantity IS NULL OR x.quantity <= 0
	) THEN
		RAISE EXCEPTION 'Invalid item quantity' USING ERRCODE = '22023';
	END IF;

	INSERT INTO orders (facility_id, session_id, coupon_count, created_by)
	VALUES (p_facility_id, p_session_id, p_coupon_count, p_created_by)
	RETURNING id INTO v_order_id;

	INSERT INTO order_items (order_id, facility_id, product_id, product_name, quantity, unit_price, line_total, is_treat)
	SELECT v_order_id, p_facility_id, p.id, p.name, x.quantity, p.price,
		CASE WHEN COALESCE(x."isTreat", false) THEN 0::numeric(10,2) ELSE p.price * x.quantity END,
		COALESCE(x."isTreat", false)
	FROM jsonb_to_recordset(p_items) AS x("productId" uuid, quantity integer, "isTreat" boolean)
	JOIN products p ON p.id = x."productId" AND p.facility_id = p_facility_id;

	GET DIAGNOSTICS v_inserted = ROW_COUNT;
	v_expected := jsonb_array_length(p_items);
	IF v_inserted <> v_expected THEN
		RAISE EXCEPTION 'One or more items are not available in this facility' USING ERRCODE = '22023';
	END IF;

	RETURN v_order_id;
END;
$$ LANGUAGE plpgsql;
