import { and, desc, eq } from "drizzle-orm";
import { getDb } from "#lib/db/client.js";
import { orders } from "#lib/db/schema/orders.js";
import { registerSessions } from "#lib/db/schema/register-sessions.js";
import { UuidSchema } from "#lib/schemas.js";
import { resolveUserContext } from "#lib/server/auth.js";
import { loadOrderViews } from "#lib/server/order-views.js";
import { facilityFilter } from "#lib/server/scope.js";
import type { RequestHandler } from "./$types";

export const GET: RequestHandler = async ({ params, locals }) => {
	if (!locals.userId) return Response.json({ error: "Unauthorized" }, { status: 401 });

	const id = UuidSchema.safeParse(params.id);
	if (!id.success) return Response.json({ error: "Invalid session id" }, { status: 400 });

	const ctx = await resolveUserContext(locals.userId);
	if (!(ctx.membership && ctx.facilityIds.length))
		return Response.json({ error: "Forbidden" }, { status: 403 });

	const db = getDb();
	const session = await db
		.select({ id: registerSessions.id })
		.from(registerSessions)
		.where(
			and(
				eq(registerSessions.id, id.data),
				facilityFilter(registerSessions.facilityId, ctx.facilityIds),
			),
		)
		.limit(1);
	if (!session.length) return Response.json({ error: "Not found" }, { status: 404 });

	const rows = await db
		.select()
		.from(orders)
		.where(and(eq(orders.sessionId, id.data), facilityFilter(orders.facilityId, ctx.facilityIds)))
		.orderBy(desc(orders.createdAt));

	return Response.json(await loadOrderViews(rows));
};
