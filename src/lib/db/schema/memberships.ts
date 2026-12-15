import { sql } from "drizzle-orm";
import {
	boolean,
	foreignKey,
	index,
	pgTable,
	text,
	timestamp,
	uniqueIndex,
	uuid,
} from "drizzle-orm/pg-core";
import { memberRoleEnum } from "./enums";
import { facilities } from "./facilities";
import { tenants } from "./tenants";
import { users } from "./users";

const memberRole = memberRoleEnum("role");

export const memberships = pgTable(
	"memberships",
	{
		id: uuid("id").primaryKey().defaultRandom(),
		userId: text("user_id")
			.notNull()
			.references(() => users.id, { onDelete: "cascade" }),
		tenantId: uuid("tenant_id")
			.notNull()
			.references(() => tenants.id, { onDelete: "cascade" }),
		facilityId: uuid("facility_id"),
		role: memberRole.notNull().default("staff"),
		isPrimary: boolean("is_primary").notNull().default(false),
		createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
		updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
	},
	(table) => [
		foreignKey({
			name: "memberships_tenant_facility_fk",
			columns: [table.tenantId, table.facilityId],
			foreignColumns: [facilities.tenantId, facilities.id],
		}).onDelete("cascade"),
		uniqueIndex("memberships_unique_primary").on(table.userId).where(sql`is_primary = true`),
		uniqueIndex("memberships_unique_tenant_wide")
			.on(table.userId, table.tenantId)
			.where(sql`facility_id IS NULL`),
		uniqueIndex("memberships_unique_facility_specific")
			.on(table.userId, table.tenantId, table.facilityId)
			.where(sql`facility_id IS NOT NULL`),
		index("memberships_user_idx").on(table.userId),
		index("memberships_tenant_idx").on(table.tenantId),
		index("memberships_facility_idx").on(table.facilityId),
	],
);
