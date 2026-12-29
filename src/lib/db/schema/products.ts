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
	unique,
	uuid,
} from "drizzle-orm/pg-core";
import { categories } from "./categories";
import { money } from "./columns";
import { facilities } from "./facilities";
import { users } from "./users";

export const products = pgTable(
	"products",
	{
		id: uuid("id").primaryKey().defaultRandom(),
		facilityId: uuid("facility_id")
			.notNull()
			.references(() => facilities.id, { onDelete: "cascade" }),
		categoryId: uuid("category_id"),
		name: text("name").notNull(),
		description: text("description"),
		price: money("price").notNull().default(0),
		stockQuantity: integer("stock_quantity").notNull().default(0),
		trackInventory: boolean("track_inventory").notNull().default(true),
		imageUrl: text("image_url"),
		createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
		updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
		createdBy: text("created_by").references(() => users.id, { onDelete: "set null" }),
	},
	(table) => [
		unique("products_facility_id_name_unique").on(table.facilityId, table.name),
		unique("products_facility_id_id_unique").on(table.facilityId, table.id),
		foreignKey({
			name: "products_category_same_facility_fk",
			columns: [table.facilityId, table.categoryId],
			foreignColumns: [categories.facilityId, categories.id],
		}),
		check("products_price_non_negative", sql`${table.price} >= 0`),
		check("products_stock_non_negative", sql`${table.stockQuantity} >= 0`),
		index("products_facility_category_idx").on(table.facilityId, table.categoryId),
		index("products_created_by_idx").on(table.createdBy),
		index("products_low_stock_idx")
			.on(table.facilityId, table.stockQuantity)
			.where(sql`track_inventory = true`),
		index("products_name_trgm_idx").using("gin", table.name.op("gin_trgm_ops")),
	],
);

export const productSaleColumns = {
	id: products.id,
	categoryId: products.categoryId,
	name: products.name,
	price: products.price,
	stockQuantity: products.stockQuantity,
	trackInventory: products.trackInventory,
};
