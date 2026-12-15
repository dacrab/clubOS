import { fetchPlans } from "#lib/server/plans.js";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = () => {
	return { plans: fetchPlans() };
};
