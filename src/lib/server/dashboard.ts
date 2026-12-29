import { and, desc, eq, gte, lt, sql } from "drizzle-orm";
import { getDb } from "#lib/db/client.js";
import { categories, categoryListColumns } from "#lib/db/schema/categories.js";
import { memberships } from "#lib/db/schema/memberships.js";
import { orderItems } from "#lib/db/schema/order-items.js";
import { orders } from "#lib/db/schema/orders.js";
import { productSaleColumns, products } from "#lib/db/schema/products.js";
import { loadOrderViews } from "#lib/server/order-views.js";
import { type DataScope, facilityFilter, lowStockThreshold } from "#lib/server/scope.js";

const EMPTY_STATS = { todayRevenue: 0, todayOrders: 0, lowStockCount: 0, activeUsers: 0 };

/** Load scoped dashboard stats, recent orders, analytics, products, and categories. */
export async function loadDashboard(scope: DataScope, fids: string[]) {
	const db = getDb();
	if (!fids.length) {
		return {
			stats: EMPTY_STATS,
			recentOrders: [],
			analytics: { revenueByDay: [], bestSellers: [], categorySales: [] },
			products: [],
			categories: [],
		};
	}

	const today = sql`CURRENT_DATE`;
	const todayStart = sql`${today}::timestamptz`;
	const todayEnd = sql`${today}::timestamptz + interval '1 day'`;
	const thresholdExpr = lowStockThreshold(scope);

	const [
		productsResult,
		categoriesResult,
		todayRows,
		lowStock,
		activeUsers,
		bestSellers,
		revenueByDay,
		recentOrdersRows,
		categorySales,
	] = await Promise.all([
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
		db
			.select({
				total: sql<string>`COALESCE(SUM(total_amount), '0')`,
				count: sql<number>`count(*)::int`,
			})
			.from(orders)
			.where(
				and(
					facilityFilter(orders.facilityId, fids),
					gte(orders.createdAt, todayStart),
					lt(orders.createdAt, todayEnd),
				),
			),
		db
			.select({ count: sql<number>`count(*)::int` })
			.from(products)
			.where(
				and(
					facilityFilter(products.facilityId, fids),
					eq(products.trackInventory, true),
					sql`${products.stockQuantity} <= ${thresholdExpr}`,
				),
			),
		db
			.select({ count: sql<number>`count(*)::int` })
			.from(memberships)
			.where(
				scope.facilityId
					? eq(memberships.facilityId, scope.facilityId)
					: eq(memberships.tenantId, scope.tenantId ?? ""),
			),
		db
			.select({
				productName: orderItems.productName,
				totalQty: sql<number>`SUM(${orderItems.quantity})::int`,
			})
			.from(orderItems)
			.where(and(facilityFilter(orderItems.facilityId, fids), eq(orderItems.isDeleted, false)))
			.groupBy(orderItems.productName)
			.orderBy(desc(sql`SUM(${orderItems.quantity})`))
			.limit(10),
		db.execute<{ day: string; revenue: string }>(sql`
			SELECT gs.d::date AS day,
				COALESCE(SUM(o.total_amount), '0') AS revenue
			FROM generate_series(CURRENT_DATE - 6, CURRENT_DATE, interval '1 day') AS gs(d)
			LEFT JOIN orders o
				ON o.facility_id = ANY(${fids})
				AND o.created_at >= gs.d
				AND o.created_at < gs.d + interval '1 day'
			GROUP BY gs.d
			ORDER BY gs.d
		`),
		db
			.select()
			.from(orders)
			.where(facilityFilter(orders.facilityId, fids))
			.orderBy(desc(orders.createdAt))
			.limit(10),
		db
			.select({
				name: sql<string>`COALESCE(${categories.name}, 'Uncategorized')`,
				quantity: sql<number>`SUM(${orderItems.quantity})::int`,
			})
			.from(orderItems)
			.innerJoin(products, eq(orderItems.productId, products.id))
			.leftJoin(categories, eq(products.categoryId, categories.id))
			.where(and(facilityFilter(orderItems.facilityId, fids), eq(orderItems.isDeleted, false)))
			.groupBy(sql`COALESCE(${categories.name}, 'Uncategorized')`)
			.orderBy(desc(sql`SUM(${orderItems.quantity})`))
			.limit(10),
	]);

	const [todayRow] = todayRows;

	return {
		stats: {
			todayRevenue: Number(todayRow?.total ?? 0),
			todayOrders: todayRow?.count ?? 0,
			lowStockCount: lowStock[0]?.count ?? 0,
			activeUsers: activeUsers[0]?.count ?? 0,
		},
		recentOrders: await loadOrderViews(recentOrdersRows),
		analytics: {
			revenueByDay: revenueByDay.map((d) => ({
				date: d.day,
				revenue: Number(d.revenue),
			})),
			bestSellers: bestSellers.map((p) => ({
				id: p.productName,
				name: p.productName,
				quantity: p.totalQty,
			})),
			categorySales: categorySales.map((c) => ({
				name: c.name,
				quantity: Number(c.quantity ?? 0),
			})),
		},
		products: productsResult,
		categories: categoriesResult,
	};
}
