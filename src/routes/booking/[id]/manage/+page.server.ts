import { error, fail } from "@sveltejs/kit";
import { eq } from "drizzle-orm";
import { getDb } from "#lib/db/client.js";
import { bookings } from "#lib/db/schema/bookings.js";
import { facilities } from "#lib/db/schema/facilities.js";
import { parseBookingDetails, UuidSchema } from "#lib/schemas.js";
import { verifyBookingToken } from "#lib/server/token.js";
import type { Actions, PageServerLoad } from "./$types";

function validateAccess(params: { id: string }, url: URL): string {
	const parsedId = UuidSchema.safeParse(params.id);
	const token = url.searchParams.get("token");
	if (!(parsedId.success && token && verifyBookingToken(parsedId.data, token))) {
		throw error(404, "Booking not found");
	}
	return parsedId.data;
}

export const load: PageServerLoad = async ({ params, url }) => {
	const bookingId = validateAccess(params, url);

	const db = getDb();
	const [row] = await db
		.select({ booking: bookings, timezone: facilities.timezone })
		.from(bookings)
		.innerJoin(facilities, eq(bookings.facilityId, facilities.id))
		.where(eq(bookings.id, bookingId))
		.limit(1);

	if (!row) throw error(404, "Booking not found");

	return {
		booking: { ...row.booking, details: parseBookingDetails(row.booking.details) },
		timezone: row.timezone,
	};
};

export const actions: Actions = {
	cancel: async ({ params, url, request }) => {
		const bookingId = validateAccess(params, url);
		const fd = await request.formData();
		const reason = String(fd.get("reason") ?? "");

		const db = getDb();
		const [existing] = await db
			.select({ status: bookings.status, notes: bookings.notes })
			.from(bookings)
			.where(eq(bookings.id, bookingId))
			.limit(1);

		if (!existing) return fail(404, { error: "Booking not found" });
		if (existing.status === "canceled") {
			return fail(400, { error: "Booking is already canceled" });
		}

		const cancelNote = `Canceled by customer.${reason ? ` Reason: ${reason}` : ""}`;
		const notes = existing.notes ? `${existing.notes}\n${cancelNote}` : cancelNote;

		await db.update(bookings).set({ status: "canceled", notes }).where(eq(bookings.id, bookingId));

		return { success: true };
	},

	reschedule: async ({ params, url, request }) => {
		const bookingId = validateAccess(params, url);
		const fd = await request.formData();
		const message = String(fd.get("message") ?? "");

		if (!message) return fail(400, { rescheduleMessage: "Please describe your request" });

		const db = getDb();
		const [existing] = await db
			.select({ notes: bookings.notes })
			.from(bookings)
			.where(eq(bookings.id, bookingId))
			.limit(1);
		if (!existing) return fail(404, { error: "Booking not found" });

		const requestNote = `Reschedule requested: ${message}`;
		const notes = existing.notes ? `${existing.notes}\n${requestNote}` : requestNote;

		await db.update(bookings).set({ notes }).where(eq(bookings.id, bookingId));

		return { rescheduleSent: true };
	},
};
