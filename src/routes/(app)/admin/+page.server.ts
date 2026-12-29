import { loadDashboard } from "#lib/server/dashboard.js";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ parent }) => {
	const { user, facilityIds, activeSession } = await parent();
	const dashboard = await loadDashboard(
		{ tenantId: user.tenantId, facilityId: user.facilityId },
		facilityIds,
	);
	return { ...dashboard, activeSession };
};
