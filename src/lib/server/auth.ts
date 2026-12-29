import { and, eq, inArray, isNull } from "drizzle-orm";
import { getDb } from "#lib/db/client.js";
import { facilities } from "#lib/db/schema/facilities.js";
import { memberships } from "#lib/db/schema/memberships.js";
import { registerSessions } from "#lib/db/schema/register-sessions.js";
import { subscriptions } from "#lib/db/schema/subscriptions.js";
import { tenants } from "#lib/db/schema/tenants.js";
import { users } from "#lib/db/schema/users.js";
import { parseTenantSettings } from "#lib/schemas.js";
import { resolveFacilityIds } from "#lib/server/scope.js";
import { MEMBER_ROLES } from "#lib/types/database.js";

const EMPTY_CTX: App.UserContext = {
	facilityIds: [],
	membership: null,
	profile: null,
	tenant: null,
	subscription: null,
	activeSession: null,
};

/** Load the caller's primary membership, tenant settings, subscription, and active register session. */
export async function resolveUserContext(userId: string): Promise<App.UserContext> {
	const db = getDb();

	const mems = await db
		.select({
			role: memberships.role,
			tenantId: memberships.tenantId,
			facilityId: memberships.facilityId,
			fullName: users.fullName,
			tenant: tenants,
			subscription: subscriptions,
		})
		.from(memberships)
		.where(and(eq(memberships.userId, userId), eq(memberships.isPrimary, true)))
		.leftJoin(tenants, eq(memberships.tenantId, tenants.id))
		.leftJoin(subscriptions, eq(memberships.tenantId, subscriptions.tenantId))
		.leftJoin(users, eq(memberships.userId, users.id))
		.limit(1);

	const memRow = mems[0];
	if (!memRow) return EMPTY_CTX;

	const facilityIdsOfTenant = db
		.select({ id: facilities.id })
		.from(facilities)
		.where(eq(facilities.tenantId, memRow.tenantId));
	const activeSessionQuery = db
		.select()
		.from(registerSessions)
		.where(
			and(
				memRow.facilityId
					? eq(registerSessions.facilityId, memRow.facilityId)
					: inArray(registerSessions.facilityId, facilityIdsOfTenant),
				isNull(registerSessions.closedAt),
			),
		)
		.limit(1);
	const [fids, activeSessions] = await Promise.all([
		resolveFacilityIds({ tenantId: memRow.tenantId, facilityId: memRow.facilityId }),
		activeSessionQuery,
	]);

	const role = MEMBER_ROLES.includes(memRow.role) ? memRow.role : "staff";

	return {
		facilityIds: fids,
		membership: {
			role,
			tenantId: memRow.tenantId,
			facilityId: memRow.facilityId,
		},
		profile: memRow.fullName ? { fullName: memRow.fullName } : null,
		tenant: memRow.tenant ? { settings: parseTenantSettings(memRow.tenant.settings) } : null,
		subscription: memRow.subscription,
		activeSession: activeSessions[0] ?? null,
	};
}
