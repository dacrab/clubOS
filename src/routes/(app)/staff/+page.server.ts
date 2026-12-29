import { desc, eq, sql } from "drizzle-orm";
import { getDb } from "#lib/db/client.js";
import { categories, categoryListColumns } from "#lib/db/schema/categories.js";
import { orders } from "#lib/db/schema/orders.js";
import { productSaleColumns, products } from "#lib/db/schema/products.js";
import { loadOrderViews } from "#lib/server/order-views.js";
import { facilityFilter } from "#lib/server/scope.js";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ parent }) => {
	const { facilityIds: fids, activeSession } = await parent();
	const db = getDb();

	const [recentOrdersResult, sessionSalesResult, productsResult, categoriesResult] =
		await Promise.all([
			activeSession
				? db
						.select()
						.from(orders)
						.where(eq(orders.sessionId, activeSession.id))
						.orderBy(desc(orders.createdAt))
						.limit(5)
				: [],
			activeSession
				? db
						.select({ total: sql<string>`COALESCE(SUM(total_amount), '0')` })
						.from(orders)
						.where(eq(orders.sessionId, activeSession.id))
				: [],
			db
				.select(productSaleColumns)
				.from(products)
				.where(facilityFilter(products.facilityId, fids))
				.orderBy(products.name),
			db
				.select(categoryListColumns)
				.from(categories)
				.where(facilityFilter(categories.facilityId, fids))
				.orderBy(categories.name),
		]);

	return {
		recentOrders: await loadOrderViews(recentOrdersResult),
		sessionSalesTotal: Number(sessionSalesResult[0]?.total ?? 0),
		products: productsResult,
		categories: categoriesResult,
		activeSession,
	};
};
