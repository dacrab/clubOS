import { sql } from "drizzle-orm";
import { check, index, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { money } from "./columns";
import { facilities } from "./facilities";
import { users } from "./users";

export const registerSessions = pgTable(
	"register_sessions",
	{
		id: uuid("id").primaryKey().defaultRandom(),
		facilityId: uuid("facility_id")
			.notNull()
			.references(() => facilities.id, { onDelete: "cascade" }),
		openedBy: text("opened_by")
			.notNull()
			.references(() => users.id, { onDelete: "restrict" }),
		closedBy: text("closed_by").references(() => users.id, { onDelete: "set null" }),
		openedAt: timestamp("opened_at", { withTimezone: true }).notNull().defaultNow(),
		closedAt: timestamp("closed_at", { withTimezone: true }),
		openingCash: money("opening_cash").notNull().default(0),
		closingCash: money("closing_cash"),
		expectedCash: money("expected_cash"),
		notes: text("notes"),
		createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
	},
	(table) => [
		uniqueIndex("register_sessions_one_open_per_facility")
			.on(table.facilityId)
			.where(sql`closed_at IS NULL`),
		check(
			"register_sessions_closed_after_opened",
			sql`${table.closedAt} IS NULL OR ${table.closedAt} >= ${table.openedAt}`,
		),
		check("register_sessions_opening_cash_non_negative", sql`${table.openingCash} >= 0`),
		check(
			"register_sessions_closing_cash_non_negative",
			sql`${table.closingCash} IS NULL OR ${table.closingCash} >= 0`,
		),
		check(
			"register_sessions_expected_cash_non_negative",
			sql`${table.expectedCash} IS NULL OR ${table.expectedCash} >= 0`,
		),
		index("register_sessions_facility_created_idx").on(table.facilityId, table.createdAt),
		index("register_sessions_opened_by_idx").on(table.openedBy),
		index("register_sessions_closed_by_idx").on(table.closedBy),
	],
);
