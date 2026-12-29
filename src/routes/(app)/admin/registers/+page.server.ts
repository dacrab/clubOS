import { and, desc, inArray, sql } from "drizzle-orm";
import { getDb } from "#lib/db/client.js";
import { orders } from "#lib/db/schema/orders.js";
import { registerSessions } from "#lib/db/schema/register-sessions.js";
import { PER_PAGE, pageCount, parsePageQuery } from "#lib/server/pagination.js";
import { facilityFilter } from "#lib/server/scope.js";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ parent, url }) => {
	const { facilityIds: fids } = await parent();
	const db = getDb();
	const { page, from } = parsePageQuery(url);

	if (!fids.length) return { sessions: [], page, totalPages: 0 };

	const [countResult, sessionRows] = await Promise.all([
		db
			.select({ count: sql<number>`count(*)::int` })
			.from(registerSessions)
			.where(facilityFilter(registerSessions.facilityId, fids)),
		db
			.select()
			.from(registerSessions)
			.where(facilityFilter(registerSessions.facilityId, fids))
			.orderBy(desc(registerSessions.createdAt))
			.limit(PER_PAGE)
			.offset(from),
	]);

	const sessionIds = sessionRows.map((s) => s.id);
	const aggregates = sessionIds.length
		? await db
				.select({
					sessionId: orders.sessionId,
					orderCount: sql<number>`count(*)::int`,
					orderTotal: sql<string>`COALESCE(SUM(${orders.totalAmount}), '0')`,
				})
				.from(orders)
				.where(and(facilityFilter(orders.facilityId, fids), inArray(orders.sessionId, sessionIds)))
				.groupBy(orders.sessionId)
		: [];
	const bySession = new Map(aggregates.map((a) => [a.sessionId, a]));
	const totalCount = Number(countResult[0]?.count ?? 0);

	return {
		sessions: sessionRows.map((s) => {
			const agg = bySession.get(s.id);
			return {
				...s,
				orderCount: agg?.orderCount ?? 0,
				orderTotal: Number(agg?.orderTotal ?? 0),
			};
		}),
		page,
		totalPages: pageCount(totalCount),
	};
};
