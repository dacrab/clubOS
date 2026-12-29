import { error } from "@sveltejs/kit";
import { and, asc, eq, gte, ilike, sql } from "drizzle-orm";
import { getDb } from "#lib/db/client.js";
import { bookings } from "#lib/db/schema/bookings.js";
import { BookingTypeSchema, parseBookingDetails } from "#lib/schemas.js";
import { PER_PAGE, pageCount, parsePageQuery } from "#lib/server/pagination.js";
import { facilityFilter } from "#lib/server/scope.js";
import { escapeLike } from "#lib/utils/helpers.js";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ params, parent, url }) => {
	const parsedType = BookingTypeSchema.safeParse(params.type);
	if (!parsedType.success) throw error(404, "Invalid booking type");
	const type = parsedType.data;

	const { facilityIds: fids } = await parent();
	const db = getDb();
	const { page, from, search } = parsePageQuery(url);

	const sevenDaysAgo = new Date();
	sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

	const filters = [
		eq(bookings.type, type),
		facilityFilter(bookings.facilityId, fids),
		gte(bookings.startsAt, sevenDaysAgo),
		search ? ilike(bookings.customerName, `%${escapeLike(search)}%`) : undefined,
	];

	const [countResult, bookingsResult] = await Promise.all([
		db
			.select({ count: sql<number>`count(*)` })
			.from(bookings)
			.where(and(...filters)),
		db
			.select()
			.from(bookings)
			.where(and(...filters))
			.orderBy(asc(bookings.startsAt))
			.limit(PER_PAGE)
			.offset(from),
	]);

	const totalCount = Number(countResult[0]?.count ?? 0);

	return {
		bookings: bookingsResult.map((booking) => ({
			...booking,
			details: parseBookingDetails(booking.details),
		})),
		type,
		page,
		totalPages: pageCount(totalCount),
		search,
	};
};
