import { and, eq, ne, sql } from "drizzle-orm";
import { bookings } from "#lib/db/schema/bookings.js";
import { BookingConflictFilterSchema, BookingFormSchema } from "#lib/schemas.js";
import { type ActionContext, filterId, forbidden, invalidRequest } from "../action-context.js";

export async function insertBooking(a: ActionContext): Promise<Response> {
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

export async function updateBooking(a: ActionContext): Promise<Response> {
	const id = filterId(a.filter);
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

export async function deleteBooking(a: ActionContext): Promise<Response> {
	const id = filterId(a.filter);
	if (!id) return invalidRequest();
	const [row] = await a.db
		.delete(bookings)
		.where(and(eq(bookings.id, id), eq(bookings.facilityId, a.facilityId)))
		.returning();
	if (!row) return forbidden();
	return Response.json({ success: true });
}

export async function checkBookingConflict(a: ActionContext): Promise<Response> {
	// UI pre-check only; bookings_no_overlap enforces the invariant in the DB.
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
				sql`(tstzrange(${bookings.startsAt}, ${bookings.endsAt}) && tstzrange(${conflictFilter.data.startsAt}::timestamptz, ${conflictFilter.data.endsAt}::timestamptz))`,
				conflictFilter.data.excludeId ? ne(bookings.id, conflictFilter.data.excludeId) : undefined,
			),
		);
	return Response.json({ conflict: Number(conf[0]?.count ?? 0) > 0 });
}
