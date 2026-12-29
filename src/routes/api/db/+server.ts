import { hasRole } from "#lib/config/auth.js";
import { getDb } from "#lib/db/client.js";
import { DbRequestSchema } from "#lib/schemas.js";
import { type ActionContext, forbidden } from "#lib/server/action-context.js";
import {
	checkBookingConflict,
	deleteBooking,
	insertBooking,
	updateBooking,
} from "#lib/server/actions/bookings.js";
import {
	deleteCategory,
	deleteProduct,
	insertCategory,
	insertProduct,
	searchProducts,
	updateCategory,
	updateProduct,
} from "#lib/server/actions/catalog.js";
import {
	closeRegisterSession,
	createOrder,
	insertRegisterSession,
} from "#lib/server/actions/sales.js";
import { resolveUserContext } from "#lib/server/auth.js";
import { mapDbError } from "#lib/server/db-errors.js";
import { parseJsonBody } from "#lib/server/http.js";
import type { DbAction, MemberRole } from "#lib/types/database.js";
import type { RequestHandler } from "./$types";

const ACTIONS: Record<
	DbAction,
	{ minRole: MemberRole; handle: (a: ActionContext) => Promise<Response> }
> = {
	"products.insert": { minRole: "admin", handle: insertProduct },
	"products.update": { minRole: "admin", handle: updateProduct },
	"products.delete": { minRole: "admin", handle: deleteProduct },
	"products.search": { minRole: "staff", handle: searchProducts },
	"categories.insert": { minRole: "admin", handle: insertCategory },
	"categories.update": { minRole: "admin", handle: updateCategory },
	"categories.delete": { minRole: "admin", handle: deleteCategory },
	"bookings.insert": { minRole: "manager", handle: insertBooking },
	"bookings.update": { minRole: "manager", handle: updateBooking },
	"bookings.delete": { minRole: "manager", handle: deleteBooking },
	"bookings.checkConflict": { minRole: "manager", handle: checkBookingConflict },
	"registerSessions.insert": { minRole: "staff", handle: insertRegisterSession },
	"registerSessions.close": { minRole: "staff", handle: closeRegisterSession },
	"orders.create": { minRole: "staff", handle: createOrder },
};

export const POST: RequestHandler = async ({ request, locals }) => {
	const userId = locals.userId;
	if (!userId) return Response.json({ error: "Unauthorized" }, { status: 401 });

	const ctx = await resolveUserContext(userId);
	if (!ctx.membership) return forbidden("No membership");
	const { facilityId, role } = ctx.membership;

	const parsed = DbRequestSchema.safeParse(await parseJsonBody(request));
	if (!parsed.success) return Response.json({ error: "Invalid request" }, { status: 400 });
	const { action, data, filter } = parsed.data;

	const config = ACTIONS[action];
	if (!hasRole(role, config.minRole)) return forbidden("Insufficient role");

	const db = getDb();
	if (!facilityId) return forbidden();

	try {
		return await config.handle({ db, userId, facilityId, data, filter });
	} catch (err) {
		const mapped = mapDbError(err);
		if (mapped) return Response.json({ error: mapped.message }, { status: mapped.status });
		throw err;
	}
};
