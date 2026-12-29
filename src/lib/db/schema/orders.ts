import { sql } from "drizzle-orm";
import { check, index, integer, pgTable, text, timestamp, unique, uuid } from "drizzle-orm/pg-core";
import { money } from "./columns";
import { facilities } from "./facilities";
import { registerSessions } from "./register-sessions";
import { users } from "./users";

export const orders = pgTable(
	"orders",
	{
		id: uuid("id").primaryKey().defaultRandom(),
		facilityId: uuid("facility_id")
			.notNull()
			.references(() => facilities.id, { onDelete: "cascade" }),
		sessionId: uuid("session_id").references(() => registerSessions.id, {
			onDelete: "set null",
		}),
		subtotal: money("subtotal").notNull().default(0),
		discountAmount: money("discount_amount").notNull().default(0),
		totalAmount: money("total_amount").notNull().default(0),
		couponCount: integer("coupon_count").notNull().default(0),
		createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
		updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
		createdBy: text("created_by")
			.notNull()
			.references(() => users.id, { onDelete: "restrict" }),
	},
	(table) => [
		unique("orders_id_facility_id_unique").on(table.id, table.facilityId),
		check("orders_subtotal_non_negative", sql`${table.subtotal} >= 0`),
		check("orders_discount_non_negative", sql`${table.discountAmount} >= 0`),
		check("orders_total_non_negative", sql`${table.totalAmount} >= 0`),
		check("orders_coupon_count_non_negative", sql`${table.couponCount} >= 0`),
		check(
			"orders_total_matches_subtotal_and_discount",
			sql`${table.totalAmount} = GREATEST(${table.subtotal} - ${table.discountAmount}, 0)`,
		),
		index("orders_facility_created_idx").on(table.facilityId, table.createdAt),
		index("orders_created_by_idx").on(table.createdBy),
		index("orders_session_idx").on(table.sessionId),
	],
);
