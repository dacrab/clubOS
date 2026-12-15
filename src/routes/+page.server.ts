import { redirect } from "@sveltejs/kit";
import { getHomeForRole } from "#lib/config/auth.js";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = ({ locals }) => {
	const ctx = locals.userCtx;
	if (!locals.userId) return {};
	if (!ctx?.membership) throw redirect(307, "/onboarding");
	throw redirect(307, getHomeForRole(ctx.membership.role));
};
