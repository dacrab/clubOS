import { and, eq, isNull, or } from "drizzle-orm";
import { clerkClient } from "svelte-clerk/server";
import { getDb } from "#lib/db/client.js";
import { memberships } from "#lib/db/schema/memberships.js";
import { users } from "#lib/db/schema/users.js";
import type { PageServerLoad } from "./$types";

const CLERK_BATCH_SIZE = 500;

export const load: PageServerLoad = async ({ parent }) => {
	const { user } = await parent();
	const db = getDb();

	const rows = await db
		.select({ userId: memberships.userId, role: memberships.role, fullName: users.fullName })
		.from(memberships)
		.innerJoin(users, eq(users.id, memberships.userId))
		.where(
			and(
				eq(memberships.tenantId, user.tenantId ?? ""),
				user.facilityId
					? or(isNull(memberships.facilityId), eq(memberships.facilityId, user.facilityId))
					: undefined,
			),
		);

	if (!rows.length) return { users: [] };

	// Look up only this tenant's members in Clerk, in chunks of the API's max limit.
	const emailMap = new Map<string, string>();
	for (let i = 0; i < rows.length; i += CLERK_BATCH_SIZE) {
		const batch = rows.slice(i, i + CLERK_BATCH_SIZE).map((r) => r.userId);
		const { data } = await clerkClient.users.getUserList({
			userId: batch,
			limit: batch.length,
		});
		for (const u of data) {
			emailMap.set(u.id, u.emailAddresses[0]?.emailAddress ?? "");
		}
	}

	return {
		users: rows.map((u) => ({
			id: u.userId,
			email: emailMap.get(u.userId) ?? "",
			fullName: u.fullName,
			role: u.role,
		})),
	};
};
