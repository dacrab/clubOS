import { redirect } from "@sveltejs/kit";
import { getHomeForRole } from "#lib/config/auth.js";
import { resolveUserContext } from "#lib/server/auth.js";
import { fetchPlans } from "#lib/server/plans.js";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ locals }) => {
	const userId = locals.userId;
	if (!userId) throw redirect(307, "/signup");

	const ctx = await resolveUserContext(userId);
	if (ctx.membership?.tenantId) throw redirect(307, getHomeForRole(ctx.membership.role));

	return { plans: fetchPlans() };
};
