import { redirect } from "@sveltejs/kit";
import { getHomeForRole } from "#lib/config/auth.js";
import { fetchPlans } from "#lib/server/plans.js";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = ({ locals }) => {
	const ctx = locals.userCtx;
	if (ctx?.membership?.tenantId) throw redirect(307, getHomeForRole(ctx.membership.role));

	return { plans: fetchPlans() };
};
