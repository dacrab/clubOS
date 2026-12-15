import { sql } from "drizzle-orm";
import {
	boolean,
	check,
	foreignKey,
	index,
	integer,
	pgTable,
	text,
	timestamp,
	uuid,
} from "drizzle-orm/pg-core";
import { money } from "./columns";
import { facilities } from "./facilities";
import { orders } from "./orders";
import { products } from "./products";

export const orderItems = pgTable(
	"order_items",
	{
		id: uuid("id").primaryKey().defaultRandom(),
		orderId: uuid("order_id").notNull(),
		facilityId: uuid("facility_id")
			.notNull()
			.references(() => facilities.id, { onDelete: "cascade" }),
		productId: uuid("product_id").notNull(),
		productName: text("product_name").notNull(),
		quantity: integer("quantity").notNull().default(1),
		unitPrice: money("unit_price").notNull(),
		lineTotal: money("line_total").notNull(),
		isTreat: boolean("is_treat").notNull().default(false),
		isDeleted: boolean("is_deleted").notNull().default(false),
		createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
	},
	(table) => [
		foreignKey({
			name: "order_items_order_facility_fk",
			columns: [table.orderId, table.facilityId],
			foreignColumns: [orders.id, orders.facilityId],
		}).onDelete("cascade"),
		foreignKey({
			name: "order_items_product_facility_fk",
			columns: [table.productId, table.facilityId],
			foreignColumns: [products.id, products.facilityId],
		}).onDelete("restrict"),
		check("order_items_quantity_positive", sql`${table.quantity} > 0`),
		check("order_items_unit_price_non_negative", sql`${table.unitPrice} >= 0`),
		check("order_items_line_total_non_negative", sql`${table.lineTotal} >= 0`),
		check(
			"order_items_line_total_matches",
			sql`CASE WHEN ${table.isTreat} THEN ${table.lineTotal} = 0 ELSE ${table.lineTotal} = ${table.unitPrice} * ${table.quantity} END`,
		),
		index("order_items_order_idx").on(table.orderId),
		index("order_items_facility_deleted_idx").on(table.facilityId, table.isDeleted),
		index("order_items_product_facility_idx").on(table.productId, table.facilityId),
	],
);
