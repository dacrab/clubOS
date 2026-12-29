import { and, eq, sql } from "drizzle-orm";
import { categories } from "#lib/db/schema/categories.js";
import { products } from "#lib/db/schema/products.js";
import { CategoryFormSchema, ProductFormSchema } from "#lib/schemas.js";
import { escapeLike, isRecord } from "#lib/utils/helpers.js";
import { type ActionContext, filterId, forbidden, invalidRequest } from "../action-context.js";

export async function insertProduct(a: ActionContext): Promise<Response> {
	const parsed = ProductFormSchema.safeParse(a.data);
	if (!parsed.success) return invalidRequest();
	const [row] = await a.db
		.insert(products)
		.values({ ...parsed.data, facilityId: a.facilityId, createdBy: a.userId })
		.returning();
	return Response.json(row ?? null);
}

export async function updateProduct(a: ActionContext): Promise<Response> {
	const id = filterId(a.filter);
	if (!id) return invalidRequest();
	const parsed = ProductFormSchema.safeParse(a.data);
	if (!parsed.success) return invalidRequest();
	const [row] = await a.db
		.update(products)
		.set(parsed.data)
		.where(and(eq(products.id, id), eq(products.facilityId, a.facilityId)))
		.returning();
	if (!row) return forbidden();
	return Response.json(row);
}

export async function deleteProduct(a: ActionContext): Promise<Response> {
	const id = filterId(a.filter);
	if (!id) return invalidRequest();
	const [row] = await a.db
		.delete(products)
		.where(and(eq(products.id, id), eq(products.facilityId, a.facilityId)))
		.returning();
	if (!row) return forbidden();
	return Response.json({ success: true });
}

export async function searchProducts(a: ActionContext): Promise<Response> {
	const text =
		isRecord(a.data) && typeof a.data["searchText"] === "string" ? a.data["searchText"] : "";
	const rows = await a.db
		.select()
		.from(products)
		.where(
			and(
				eq(products.facilityId, a.facilityId),
				text ? sql`${products.name} ILIKE ${`%${escapeLike(text)}%`}` : undefined,
			),
		)
		.orderBy(products.name)
		.limit(20);
	return Response.json(rows);
}

export async function insertCategory(a: ActionContext): Promise<Response> {
	const parsed = CategoryFormSchema.safeParse(a.data);
	if (!parsed.success) return invalidRequest();
	const [row] = await a.db
		.insert(categories)
		.values({ ...parsed.data, facilityId: a.facilityId })
		.returning();
	return Response.json(row ?? null);
}

export async function updateCategory(a: ActionContext): Promise<Response> {
	const id = filterId(a.filter);
	if (!id) return invalidRequest();
	const parsed = CategoryFormSchema.safeParse(a.data);
	if (!parsed.success) return invalidRequest();
	const [row] = await a.db
		.update(categories)
		.set(parsed.data)
		.where(and(eq(categories.id, id), eq(categories.facilityId, a.facilityId)))
		.returning();
	if (!row) return forbidden();
	return Response.json(row);
}

export async function deleteCategory(a: ActionContext): Promise<Response> {
	const id = filterId(a.filter);
	if (!id) return invalidRequest();
	// The categories_unlink_children DB trigger clears product/parent references.
	const [row] = await a.db
		.delete(categories)
		.where(and(eq(categories.id, id), eq(categories.facilityId, a.facilityId)))
		.returning();
	if (!row) return forbidden();
	return Response.json({ success: true });
}
