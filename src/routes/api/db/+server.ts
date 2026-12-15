import { and, eq, inArray, isNull, ne, sql } from "drizzle-orm";
import { mergeSettings } from "#lib/config/settings.js";
import { type DbClient, getDb } from "#lib/db/client.js";
import { bookings } from "#lib/db/schema/bookings.js";
import { categories } from "#lib/db/schema/categories.js";
import { orderItems } from "#lib/db/schema/order-items.js";
import { orders } from "#lib/db/schema/orders.js";
import { products } from "#lib/db/schema/products.js";
import { registerSessions } from "#lib/db/schema/register-sessions.js";
import {
	BookingConflictFilterSchema,
	BookingFormSchema,
	CategoryFormSchema,
	DbRequestSchema,
	OrderCreateFilterSchema,
	ProductFormSchema,
	RegisterSessionCloseFilterSchema,
	RegisterSessionOpenSchema,
} from "#lib/schemas.js";
import { resolveUserContext } from "#lib/server/auth.js";
import { mapDbError } from "#lib/server/db-errors.js";
import type { DbAction, MemberRole } from "#lib/types/database.js";
import { escapeLike } from "#lib/utils/helpers.js";
import type { RequestHandler } from "./$types";

function forbidden(msg = "Forbidden") {
	return Response.json({ error: msg }, { status: 403 });
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** A filter id must be a uuid: the column is uuid-typed, so a non-uuid string
 * would surface as a Postgres cast error instead of an invalid request. */
function idFrom(filter: Record<string, unknown> | undefined): string | null {
	const id = filter?.["id"];
	return typeof id === "string" && UUID_RE.test(id) ? id : null;
}

type UserContext = Awaited<ReturnType<typeof resolveUserContext>>;

type ActionContext = {
	db: DbClient;
	userId: string;
	facilityId: string;
	ctx: UserContext;
	data: Record<string, unknown> | undefined;
	filter: Record<string, unknown> | undefined;
};

const invalidRequest = () => Response.json({ error: "Invalid request" }, { status: 400 });

// ── Products ──
async function handleProductsInsert(a: ActionContext): Promise<Response> {
	const parsed = ProductFormSchema.safeParse(a.data);
	if (!parsed.success) return invalidRequest();
	const [row] = await a.db
		.insert(products)
		.values({ ...parsed.data, facilityId: a.facilityId, createdBy: a.userId })
		.returning();
	return Response.json(row ?? null);
}

async function handleProductsUpdate(a: ActionContext): Promise<Response> {
	const id = idFrom(a.filter);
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

async function handleProductsDelete(a: ActionContext): Promise<Response> {
	const id = idFrom(a.filter);
	if (!id) return invalidRequest();
	const [row] = await a.db
		.delete(products)
		.where(and(eq(products.id, id), eq(products.facilityId, a.facilityId)))
		.returning();
	if (!row) return forbidden();
	return Response.json({ success: true });
}

async function handleProductsSearch(a: ActionContext): Promise<Response> {
	const text = String(a.data?.["searchText"] ?? "");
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

// ── Categories ──
async function handleCategoriesInsert(a: ActionContext): Promise<Response> {
	const parsed = CategoryFormSchema.safeParse(a.data);
	if (!parsed.success) return invalidRequest();
	const [row] = await a.db
		.insert(categories)
		.values({ ...parsed.data, facilityId: a.facilityId })
		.returning();
	return Response.json(row ?? null);
}

async function handleCategoriesUpdate(a: ActionContext): Promise<Response> {
	const id = idFrom(a.filter);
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

async function handleCategoriesDelete(a: ActionContext): Promise<Response> {
	const id = idFrom(a.filter);
	if (!id) return invalidRequest();
	// Category references are facility-scoped FKs with no cascade; unlink them explicitly.
	const deleted = await a.db.transaction(async (tx) => {
		await tx
			.update(products)
			.set({ categoryId: null })
			.where(and(eq(products.facilityId, a.facilityId), eq(products.categoryId, id)));
		await tx
			.update(categories)
			.set({ parentId: null })
			.where(and(eq(categories.facilityId, a.facilityId), eq(categories.parentId, id)));
		const [row] = await tx
			.delete(categories)
			.where(and(eq(categories.id, id), eq(categories.facilityId, a.facilityId)))
			.returning();
		return row;
	});
	if (!deleted) return forbidden();
	return Response.json({ success: true });
}

// ── Bookings ──
async function handleBookingsInsert(a: ActionContext): Promise<Response> {
	const parsed = BookingFormSchema.safeParse(a.data);
	if (!parsed.success) return invalidRequest();
	// Bookings overlap protection is the bookings_no_overlap exclusion
	// constraint; its 23P01 error is mapped to a 409 by mapDbError.
	const [row] = await a.db
		.insert(bookings)
		.values({ ...parsed.data, facilityId: a.facilityId, createdBy: a.userId })
		.returning();
	return Response.json(row ?? null);
}

async function handleBookingsUpdate(a: ActionContext): Promise<Response> {
	const id = idFrom(a.filter);
	if (!id) return invalidRequest();
	const parsed = BookingFormSchema.safeParse(a.data);
	if (!parsed.success) return invalidRequest();
	const [row] = await a.db
		.update(bookings)
		.set(parsed.data)
		.where(and(eq(bookings.id, id), eq(bookings.facilityId, a.facilityId)))
		.returning();
	if (!row) return forbidden();
	return Response.json(row);
}

async function handleBookingsDelete(a: ActionContext): Promise<Response> {
	const id = idFrom(a.filter);
	if (!id) return invalidRequest();
	const [row] = await a.db
		.delete(bookings)
		.where(and(eq(bookings.id, id), eq(bookings.facilityId, a.facilityId)))
		.returning();
	if (!row) return forbidden();
	return Response.json({ success: true });
}

async function handleBookingsCheckConflict(a: ActionContext): Promise<Response> {
	// UI pre-check only; the hard guarantee is the bookings_no_overlap
	// exclusion constraint (drizzle/0004), with the tx re-check in
	// `bookings.insert` as defense-in-depth.
	const conflictFilter = BookingConflictFilterSchema.safeParse(a.filter);
	if (!conflictFilter.success) return invalidRequest();
	const bookingType = conflictFilter.data.type ?? "event";
	const conf = await a.db
		.select({ count: sql<number>`count(*)::int` })
		.from(bookings)
		.where(
			and(
				eq(bookings.facilityId, a.facilityId),
				eq(bookings.type, bookingType),
				ne(bookings.status, "canceled"),
				sql`${bookings.startsAt} < ${conflictFilter.data.endsAt}::timestamptz`,
				sql`${bookings.endsAt} > ${conflictFilter.data.startsAt}::timestamptz`,
				conflictFilter.data.excludeId ? ne(bookings.id, conflictFilter.data.excludeId) : undefined,
			),
		);
	return Response.json({ conflict: Number(conf[0]?.count ?? 0) > 0 });
}

// ── Register Sessions ──
async function handleRegisterSessionsInsert(a: ActionContext): Promise<Response> {
	const parsed = RegisterSessionOpenSchema.safeParse(a.data);
	if (!parsed.success) return invalidRequest();
	const [row] = await a.db
		.insert(registerSessions)
		.values({ ...parsed.data, facilityId: a.facilityId, openedBy: a.userId })
		.returning();
	return Response.json(row ?? null);
}

async function handleRegisterSessionsClose(a: ActionContext): Promise<Response> {
	const closeFilter = RegisterSessionCloseFilterSchema.safeParse(a.filter);
	if (!closeFilter.success) return invalidRequest();
	const facilityId = a.facilityId;
	const sessionId = closeFilter.data.sessionId;
	// Snapshot the order sum inside the same UPDATE so a concurrent order cannot
	// slip into the total, and only an open session can be closed.
	const [closed] = await a.db
		.update(registerSessions)
		.set({
			closedBy: a.userId,
			closedAt: sql`now()`,
			closingCash: closeFilter.data.closingCash ?? null,
			expectedCash: sql`COALESCE((SELECT SUM(o.total_amount) FROM orders o WHERE o.session_id = ${registerSessions.id} AND o.facility_id = ${facilityId}), 0)`,
			notes: closeFilter.data.notes ?? null,
		})
		.where(
			and(
				eq(registerSessions.id, sessionId),
				eq(registerSessions.facilityId, facilityId),
				isNull(registerSessions.closedAt),
			),
		)
		.returning({ id: registerSessions.id });
	if (closed) return Response.json({ success: true });

	const [existing] = await a.db
		.select({ closedAt: registerSessions.closedAt })
		.from(registerSessions)
		.where(and(eq(registerSessions.id, sessionId), eq(registerSessions.facilityId, facilityId)))
		.limit(1);
	if (existing)
		return Response.json({ error: "Register session is already closed" }, { status: 409 });
	return forbidden();
}

// ── Orders ──
type OrderLineItem = {
	productId: string;
	productName: string;
	quantity: number;
	unitPrice: number;
	lineTotal: number;
	isTreat: boolean;
};

const roundMoney = (value: number): number => Math.round((value + Number.EPSILON) * 100) / 100;

async function resolveOrderLineItems(
	db: DbClient,
	facilityId: string,
	items: { productId: string; quantity: number; isTreat?: boolean | undefined }[],
): Promise<{ ok: true; lineItems: OrderLineItem[] } | { ok: false; response: Response }> {
	// Look up prices server-side — never trust client-supplied prices.
	const productIds = [...new Set(items.map((i) => i.productId))];
	const productRows = await db
		.select({
			id: products.id,
			name: products.name,
			price: products.price,
		})
		.from(products)
		.where(and(eq(products.facilityId, facilityId), inArray(products.id, productIds)));

	const productById = new Map(productRows.map((p) => [p.id, p]));

	const lineItems: OrderLineItem[] = [];
	for (const item of items) {
		const product = productById.get(item.productId);
		if (!product)
			return {
				ok: false,
				response: Response.json(
					{ error: "One or more items are not available in this facility" },
					{ status: 400 },
				),
			};
		const isTreat = item.isTreat ?? false;
		lineItems.push({
			productId: product.id,
			productName: product.name,
			quantity: item.quantity,
			unitPrice: product.price,
			lineTotal: isTreat ? 0 : roundMoney(product.price * item.quantity),
			isTreat,
		});
	}
	return { ok: true, lineItems };
}

async function handleOrdersCreate(a: ActionContext): Promise<Response> {
	const facilityId = a.facilityId;
	const orderFilter = OrderCreateFilterSchema.safeParse(a.filter);
	if (!orderFilter.success) return Response.json({ error: "No items" }, { status: 400 });

	const { items, couponCount = 0 } = orderFilter.data;

	const resolved = await resolveOrderLineItems(a.db, facilityId, items);
	if (!resolved.ok) return resolved.response;

	const session = await a.db
		.select({ id: registerSessions.id })
		.from(registerSessions)
		.where(
			and(
				eq(registerSessions.id, orderFilter.data.sessionId),
				eq(registerSessions.facilityId, facilityId),
			),
		)
		.limit(1);
	if (!session[0]) return Response.json({ error: "Invalid register session" }, { status: 400 });

	const { lineItems } = resolved;
	const subtotal = roundMoney(lineItems.reduce((s, i) => s + i.lineTotal, 0));
	const couponValue = mergeSettings(a.ctx.tenant?.settings ?? null).coupons_value;
	const discountAmount = roundMoney(couponCount * couponValue);
	const totalAmount = roundMoney(Math.max(0, subtotal - discountAmount));

	const order = await a.db.transaction(async (tx) => {
		const [created] = await tx
			.insert(orders)
			.values({
				facilityId,
				sessionId: orderFilter.data.sessionId,
				subtotal,
				discountAmount,
				totalAmount,
				couponCount,
				createdBy: a.userId,
			})
			.returning();
		if (!created) throw new Error("Order insert returned no row");

		// Stock for inventory-tracked products is decremented atomically by the
		// order_items_decrement_stock trigger.
		await tx.insert(orderItems).values(
			lineItems.map((i) => ({
				orderId: created.id,
				facilityId,
				productId: i.productId,
				productName: i.productName,
				quantity: i.quantity,
				unitPrice: i.unitPrice,
				lineTotal: i.lineTotal,
				isTreat: i.isTreat,
			})),
		);

		return created;
	});

	return Response.json(order ?? null);
}

const STAFF_ROLES = ["owner", "admin", "manager", "staff"] as const;
const ADMIN_ROLES = ["owner", "admin"] as const;
const MANAGER_ROLES = ["owner", "admin", "manager"] as const;

const ACTIONS: Record<
	DbAction,
	{ roles: readonly MemberRole[]; handle: (a: ActionContext) => Promise<Response> }
> = {
	"products.insert": { roles: ADMIN_ROLES, handle: handleProductsInsert },
	"products.update": { roles: ADMIN_ROLES, handle: handleProductsUpdate },
	"products.delete": { roles: ADMIN_ROLES, handle: handleProductsDelete },
	"products.search": { roles: STAFF_ROLES, handle: handleProductsSearch },
	"categories.insert": { roles: ADMIN_ROLES, handle: handleCategoriesInsert },
	"categories.update": { roles: ADMIN_ROLES, handle: handleCategoriesUpdate },
	"categories.delete": { roles: ADMIN_ROLES, handle: handleCategoriesDelete },
	"bookings.insert": { roles: MANAGER_ROLES, handle: handleBookingsInsert },
	"bookings.update": { roles: MANAGER_ROLES, handle: handleBookingsUpdate },
	"bookings.delete": { roles: MANAGER_ROLES, handle: handleBookingsDelete },
	"bookings.checkConflict": { roles: MANAGER_ROLES, handle: handleBookingsCheckConflict },
	"registerSessions.insert": { roles: STAFF_ROLES, handle: handleRegisterSessionsInsert },
	"registerSessions.close": { roles: STAFF_ROLES, handle: handleRegisterSessionsClose },
	"orders.create": { roles: STAFF_ROLES, handle: handleOrdersCreate },
};

export const POST: RequestHandler = async ({ request, locals }) => {
	const userId = locals.userId;
	if (!userId) return Response.json({ error: "Unauthorized" }, { status: 401 });

	const ctx = await resolveUserContext(userId);
	if (!ctx.membership) return forbidden("No membership");
	const { facilityId, role } = ctx.membership;

	const body = await request.json().catch(() => null);
	const parsed = DbRequestSchema.safeParse(body);
	if (!parsed.success) return Response.json({ error: "Invalid request" }, { status: 400 });
	const { action, data, filter } = parsed.data;

	const config = ACTIONS[action];
	if (!config.roles.includes(role)) return forbidden("Insufficient role");

	const db = getDb();
	if (!facilityId) return forbidden();

	try {
		return await config.handle({ db, userId, facilityId, ctx, data, filter });
	} catch (err) {
		const mapped = mapDbError(err);
		if (mapped) return Response.json({ error: mapped.message }, { status: mapped.status });
		throw err;
	}
};
