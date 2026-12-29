import { and, eq, isNull, sql } from "drizzle-orm";
import { registerSessions } from "#lib/db/schema/register-sessions.js";
import {
	OrderCreateFilterSchema,
	RegisterSessionCloseFilterSchema,
	RegisterSessionOpenSchema,
} from "#lib/schemas.js";
import { type ActionContext, forbidden, invalidRequest } from "../action-context.js";

export async function insertRegisterSession(a: ActionContext): Promise<Response> {
	const parsed = RegisterSessionOpenSchema.safeParse(a.data);
	if (!parsed.success) return invalidRequest();
	const [row] = await a.db
		.insert(registerSessions)
		.values({ ...parsed.data, facilityId: a.facilityId, openedBy: a.userId })
		.returning();
	return Response.json(row ?? null);
}

export async function closeRegisterSession(a: ActionContext): Promise<Response> {
	const closeFilter = RegisterSessionCloseFilterSchema.safeParse(a.filter);
	if (!closeFilter.success) return invalidRequest();
	const { facilityId } = a;
	const sessionId = closeFilter.data.sessionId;
	// Only an open session can be closed; the DB trigger snapshots expected_cash
	// from the session's orders in the same UPDATE so concurrent orders can't slip in.
	const [closed] = await a.db
		.update(registerSessions)
		.set({
			closedBy: a.userId,
			closedAt: sql`now()`,
			closingCash: closeFilter.data.closingCash ?? null,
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

export async function createOrder(a: ActionContext): Promise<Response> {
	const orderFilter = OrderCreateFilterSchema.safeParse(a.filter);
	if (!orderFilter.success) return Response.json({ error: "No items" }, { status: 400 });

	const { items, couponCount = 0 } = orderFilter.data;
	const payload = JSON.stringify(
		items.map((i) => ({
			productId: i.productId,
			quantity: i.quantity,
			isTreat: i.isTreat ?? false,
		})),
	);

	// create_order validates the open session/products, inserts the order + items
	// with server-side prices, and totals are maintained by the order_items trigger.
	const rows = await a.db.execute<{ id: string }>(
		sql`SELECT create_order(${a.facilityId}, ${orderFilter.data.sessionId}, ${a.userId}, (${payload}::text)::jsonb, ${couponCount}) AS id`,
	);
	const order = rows[0];
	if (!order) throw new Error("create_order returned no row");
	return Response.json({ id: order.id });
}
