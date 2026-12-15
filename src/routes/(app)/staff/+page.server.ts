import { desc, eq, sql } from "drizzle-orm";
import { getDb } from "#lib/db/client.js";
import { categories } from "#lib/db/schema/categories.js";
import { orders } from "#lib/db/schema/orders.js";
import { products } from "#lib/db/schema/products.js";
import { loadOrderViews } from "#lib/server/order-views.js";
import { facilityFilter, resolveFacilityIds } from "#lib/server/scope.js";
import type { PageServerLoad } from "./$types";

type OrderRow = typeof orders.$inferSelect;
type ProductRow = typeof products.$inferSelect;
type CategoryRow = {
	id: string;
	name: string;
	parentId: string | null;
	description: string | null;
};

const EMPTY_ORDERS: OrderRow[] = [];
const EMPTY_PRODUCTS: ProductRow[] = [];
const EMPTY_CATEGORIES: CategoryRow[] = [];

export const load: PageServerLoad = async ({ parent }) => {
	const { user, activeSession } = await parent();
	const db = getDb();
	const fids = await resolveFacilityIds({ tenantId: user.tenantId, facilityId: user.facilityId });

	const [recentOrdersResult, sessionSalesResult, productsResult, categoriesResult] =
		await Promise.all([
			activeSession
				? db
						.select()
						.from(orders)
						.where(eq(orders.sessionId, activeSession.id))
						.orderBy(desc(orders.createdAt))
						.limit(5)
				: Promise.resolve(EMPTY_ORDERS),
			activeSession
				? db
						.select({ total: sql<string>`COALESCE(SUM(total_amount), '0')` })
						.from(orders)
						.where(eq(orders.sessionId, activeSession.id))
				: Promise.resolve([{ total: "0" }]),
			fids.length
				? db
						.select()
						.from(products)
						.where(facilityFilter(products.facilityId, fids))
						.orderBy(products.name)
				: Promise.resolve(EMPTY_PRODUCTS),
			fids.length
				? db
						.select({
							id: categories.id,
							name: categories.name,
							parentId: categories.parentId,
							description: categories.description,
						})
						.from(categories)
						.where(facilityFilter(categories.facilityId, fids))
						.orderBy(categories.name)
				: Promise.resolve(EMPTY_CATEGORIES),
		]);

	return {
		recentOrders: await loadOrderViews(recentOrdersResult),
		sessionSalesTotal: Number(sessionSalesResult[0]?.total ?? 0),
		products: productsResult,
		categories: categoriesResult,
		activeSession,
	};
};
