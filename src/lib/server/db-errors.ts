import { isRecord } from "#lib/utils/helpers.js";

interface MappedDbError {
	status: number;
	message: string;
}

interface PgErrorFields {
	code: string;
	constraint?: string;
	message?: string;
}

function stringField(record: Record<string, unknown>, key: string): string | undefined {
	const value = record[key];
	return typeof value === "string" ? value : undefined;
}

function errorFieldsFromRecord(code: string, record: Record<string, unknown>): PgErrorFields {
	const fields: PgErrorFields = { code };
	const constraint = stringField(record, "constraint_name") ?? stringField(record, "constraint");
	const message = stringField(record, "message");
	if (constraint !== undefined) fields.constraint = constraint;
	if (message !== undefined) fields.message = message;
	return fields;
}

/** Walk drizzle/postgres error cause chains to find PostgreSQL error fields. */
function pgErrorFields(err: unknown): PgErrorFields | null {
	let current: unknown = err;
	for (let depth = 0; depth < 5 && isRecord(current); depth++) {
		const code = stringField(current, "code");
		if (code !== undefined) return errorFieldsFromRecord(code, current);
		current = current["cause"];
	}
	return null;
}

const UNIQUE_MESSAGES: Record<string, string> = {
	products_facility_id_name_unique: "A product with this name already exists",
	categories_facility_id_name_unique: "A category with this name already exists",
	memberships_unique_primary: "User already has a primary membership",
	memberships_unique_tenant_wide: "User already belongs to this tenant",
	memberships_unique_facility_specific: "User already belongs to this facility",
	register_sessions_one_open_per_facility: "An active register session already exists",
	tenants_slug_unique: "That tenant slug is already taken",
	tenants_name_unique: "That tenant name is already taken",
	subscriptions_tenant_id_unique: "A subscription already exists for this tenant",
	subscriptions_polar_subscription_id_unique: "That subscription is already linked",
};

const CHECK_MESSAGES: Record<string, string> = {
	bookings_time_order: "End time must be after start time",
	bookings_details_is_object: "Invalid booking details",
	orders_total_matches_subtotal_and_discount: "Order totals are inconsistent",
	order_items_line_total_matches: "Order item total is inconsistent",
	products_price_non_negative: "Price cannot be negative",
	products_stock_non_negative: "Stock cannot be negative",
	register_sessions_closed_after_opened: "Close time must be after open time",
	register_sessions_one_open_per_facility: "An active register session already exists",
};

const FK_MESSAGES: Record<string, string> = {
	order_items_product_facility_fk: "Product cannot be deleted because it has been ordered",
	orders_session_id_register_sessions_id_fk: "Invalid register session",
	products_category_same_facility_fk: "Category does not belong to this facility",
	categories_parent_same_facility_fk: "Parent category does not belong to this facility",
	memberships_tenant_facility_fk: "Facility does not belong to this tenant",
};

/** Map expected PostgreSQL constraint errors to clean HTTP responses. */
export function mapDbError(err: unknown): MappedDbError | null {
	const fields = pgErrorFields(err);
	if (!fields) return null;

	switch (fields.code) {
		case "23P01":
			if (fields.constraint === "bookings_no_overlap") {
				return { status: 409, message: "Slot conflicts with an existing booking" };
			}
			return { status: 409, message: "Record conflicts with an existing record" };
		case "23505":
			return {
				status: 409,
				message:
					(fields.constraint && UNIQUE_MESSAGES[fields.constraint]) || "Record already exists",
			};
		case "23514":
			return {
				status: 400,
				message: (fields.constraint && CHECK_MESSAGES[fields.constraint]) || "Invalid data",
			};
		case "23503":
			return {
				status: 400,
				message:
					(fields.constraint && FK_MESSAGES[fields.constraint]) || "Referenced record not found",
			};
		case "23502":
			return { status: 400, message: "Missing required field" };
		case "22P02":
			return { status: 400, message: "Invalid identifier" };
		case "22023":
			return { status: 400, message: fields.message || "Invalid request" };
		default:
			return null;
	}
}
