import { redirect } from "@sveltejs/kit";
import { buildClerkProps } from "svelte-clerk/server";
import type { LayoutServerLoad } from "./$types";

export const load: LayoutServerLoad = async ({ locals }) => {
	const userId = locals.userId;
	if (!userId) throw redirect(307, "/");
	const ctx = locals.userCtx;
	if (!ctx?.membership) throw redirect(307, "/onboarding");

	return {
		...buildClerkProps(locals.auth()),
		user: {
			id: userId,
			fullName: ctx.profile?.fullName ?? null,
			role: ctx.membership.role,
			tenantId: ctx.membership.tenantId,
			facilityId: ctx.membership.facilityId,
		},
		settings: ctx.tenant?.settings ?? null,
		activeSession: ctx.activeSession,
		facilityIds: ctx.facilityIds,
	};
};
