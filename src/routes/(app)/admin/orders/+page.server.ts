import { and, desc, sql } from "drizzle-orm";
import { getDb } from "#lib/db/client.js";
import { orders } from "#lib/db/schema/orders.js";
import { loadOrderViews } from "#lib/server/order-views.js";
import { PER_PAGE, pageCount, parsePageQuery } from "#lib/server/pagination.js";
import { facilityFilter } from "#lib/server/scope.js";
import { uuidPrefixRange } from "#lib/utils/helpers.js";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ parent, url }) => {
	const { facilityIds: fids } = await parent();
	const db = getDb();
	const { page, from, search } = parsePageQuery(url);

	if (!fids.length) return { orders: [], page, totalPages: 0, search };

	const prefix = search ? uuidPrefixRange(search) : null;
	const whereClause = and(
		facilityFilter(orders.facilityId, fids),
		search
			? prefix
				? sql`${orders.id} >= ${prefix.lower}::uuid AND ${orders.id} <= ${prefix.upper}::uuid`
				: sql`false`
			: undefined,
	);

	const [countResult, ordersResult] = await Promise.all([
		db.select({ count: sql<number>`count(*)` }).from(orders).where(whereClause),
		db
			.select()
			.from(orders)
			.where(whereClause)
			.orderBy(desc(orders.createdAt))
			.limit(PER_PAGE)
			.offset(from),
	]);
	const totalCount = Number(countResult[0]?.count ?? 0);

	return {
		orders: await loadOrderViews(ordersResult),
		page,
		totalPages: pageCount(totalCount),
		search,
	};
};
