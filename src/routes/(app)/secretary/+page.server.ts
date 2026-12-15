import { sql } from "drizzle-orm";
import { getDb } from "#lib/db/client.js";
import { bookings } from "#lib/db/schema/bookings.js";
import { facilityFilter, resolveFacilityIds } from "#lib/server/scope.js";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ parent }) => {
	const { user } = await parent();
	const fids = await resolveFacilityIds({ tenantId: user.tenantId, facilityId: user.facilityId });
	if (!fids.length) {
		return { upcomingBirthdays: 0, upcomingFootball: 0, thisMonthTotal: 0 };
	}

	const now = new Date();
	const firstOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

	const [row] = await getDb()
		.select({
			upcomingBirthdays: sql<number>`(count(*) FILTER (WHERE ${bookings.type} = 'birthday' AND ${bookings.startsAt} >= ${now.toISOString()}::timestamptz))::int`,
			upcomingFootball: sql<number>`(count(*) FILTER (WHERE ${bookings.type} = 'football' AND ${bookings.startsAt} >= ${now.toISOString()}::timestamptz))::int`,
			thisMonthTotal: sql<number>`(count(*) FILTER (WHERE ${bookings.startsAt} >= ${firstOfMonth.toISOString()}::timestamptz))::int`,
		})
		.from(bookings)
		.where(facilityFilter(bookings.facilityId, fids));

	return {
		upcomingBirthdays: row?.upcomingBirthdays ?? 0,
		upcomingFootball: row?.upcomingFootball ?? 0,
		thisMonthTotal: row?.thisMonthTotal ?? 0,
	};
};
