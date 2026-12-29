import { sql } from "drizzle-orm";
import {
	check,
	foreignKey,
	index,
	pgTable,
	text,
	timestamp,
	unique,
	uuid,
} from "drizzle-orm/pg-core";
import { facilities } from "./facilities";

export const categories = pgTable(
	"categories",
	{
		id: uuid("id").primaryKey().defaultRandom(),
		facilityId: uuid("facility_id")
			.notNull()
			.references(() => facilities.id, { onDelete: "cascade" }),
		parentId: uuid("parent_id"),
		name: text("name").notNull(),
		description: text("description"),
		createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
		updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
	},
	(table) => [
		unique("categories_facility_id_name_unique").on(table.facilityId, table.name),
		unique("categories_facility_id_id_unique").on(table.facilityId, table.id),
		foreignKey({
			name: "categories_parent_same_facility_fk",
			columns: [table.facilityId, table.parentId],
			foreignColumns: [table.facilityId, table.id],
		}),
		check(
			"categories_not_self_parent",
			sql`${table.parentId} IS NULL OR ${table.parentId} <> ${table.id}`,
		),
		index("categories_facility_parent_idx").on(table.facilityId, table.parentId),
	],
);

export const categoryListColumns = {
	id: categories.id,
	name: categories.name,
	parentId: categories.parentId,
	description: categories.description,
};
