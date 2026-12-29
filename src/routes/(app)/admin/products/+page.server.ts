import { and, eq, ilike, sql } from "drizzle-orm";
import { getDb } from "#lib/db/client.js";
import { categories, categoryListColumns } from "#lib/db/schema/categories.js";
import { products } from "#lib/db/schema/products.js";
import { PER_PAGE, pageCount, parsePageQuery } from "#lib/server/pagination.js";
import { facilityFilter, lowStockThreshold } from "#lib/server/scope.js";
import { escapeLike } from "#lib/utils/helpers.js";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ parent, url }) => {
	const { user, facilityIds: fids } = await parent();
	const db = getDb();
	const scope = { tenantId: user.tenantId, facilityId: user.facilityId };
	const { page, from, search } = parsePageQuery(url);

	if (!fids.length) {
		return {
			lowStockProducts: [],
			paginatedProducts: [],
			categories: [],
			page,
			totalPages: 0,
			search,
		};
	}

	const thresholdExpr = lowStockThreshold(scope);
	const whereClause = and(
		facilityFilter(products.facilityId, fids),
		search ? ilike(products.name, `%${escapeLike(search)}%`) : undefined,
	);

	const [lowStockProducts, categoriesResult, countResult, paginatedProducts] = await Promise.all([
		db
			.select({
				id: products.id,
				facilityId: products.facilityId,
				name: products.name,
				price: products.price,
				stockQuantity: products.stockQuantity,
				categoryId: products.categoryId,
			})
			.from(products)
			.where(
				and(
					facilityFilter(products.facilityId, fids),
					eq(products.trackInventory, true),
					sql`${products.stockQuantity} <= ${thresholdExpr}`,
				),
			)
			.orderBy(products.name),
		db
			.select(categoryListColumns)
			.from(categories)
			.where(facilityFilter(categories.facilityId, fids))
			.orderBy(categories.name),
		db.select({ count: sql<number>`count(*)` }).from(products).where(whereClause),
		db
			.select()
			.from(products)
			.where(whereClause)
			.orderBy(products.name)
			.limit(PER_PAGE)
			.offset(from),
	]);

	const totalCount = Number(countResult[0]?.count ?? 0);

	return {
		lowStockProducts,
		paginatedProducts,
		categories: categoriesResult,
		page,
		totalPages: pageCount(totalCount),
		search,
	};
};
