import { bigserial, index, jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { tenants } from "./tenants";
import { users } from "./users";

export const auditLog = pgTable(
	"audit_log",
	{
		id: bigserial("id", { mode: "number" }).primaryKey(),
		tenantId: uuid("tenant_id").references(() => tenants.id, { onDelete: "set null" }),
		tableName: text("table_name").notNull(),
		recordId: uuid("record_id").notNull(),
		action: text("action").notNull(),
		oldData: jsonb("old_data"),
		newData: jsonb("new_data"),
		changedBy: text("changed_by").references(() => users.id, { onDelete: "set null" }),
		changedAt: timestamp("changed_at", { withTimezone: true }).notNull().defaultNow(),
	},
	(table) => [
		index("audit_log_tenant_idx").on(table.tenantId),
		index("audit_log_changed_by_idx").on(table.changedBy),
		index("audit_log_table_name_idx").on(table.tableName),
	],
);
