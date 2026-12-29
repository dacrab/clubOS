import { and, eq } from "drizzle-orm";
import { isAdminRole } from "#lib/config/auth.js";
import { getDb } from "#lib/db/client.js";
import { memberships } from "#lib/db/schema/memberships.js";
import type { MemberRole } from "#lib/types/database.js";

export interface AdminCtx {
	tenantId: string;
	callerId: string;
	callerRole: MemberRole;
}

const text = (msg: string, status: number): Response => new Response(msg, { status });

/** Ensure the caller is an admin or owner; returns their tenant context or an HTTP error response. */
export async function requireAdmin(userId: string | null): Promise<AdminCtx | Response> {
	if (!userId) return text("Unauthorized", 401);
	const mems = await getDb()
		.select({ tenantId: memberships.tenantId, role: memberships.role })
		.from(memberships)
		.where(and(eq(memberships.userId, userId), eq(memberships.isPrimary, true)))
		.limit(1);

	const m = mems[0];
	if (!(m && isAdminRole(m.role))) return text("Forbidden", 403);
	return { tenantId: m.tenantId, callerId: userId, callerRole: m.role };
}

/** Owners may assign any role; other admins cannot grant or modify the owner role. */
export function canAssign(caller: MemberRole, target: MemberRole | undefined): boolean {
	return !target || caller === "owner" || target !== "owner";
}
