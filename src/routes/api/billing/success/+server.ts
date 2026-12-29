import { isRedirect, redirect } from "@sveltejs/kit";
import { findPlanByProductId } from "#lib/config/plans.js";
import { resolveUserContext } from "#lib/server/auth.js";
import { getCheckout, safeTenantId, toIso, upsertSubscription } from "#lib/server/polar.js";
import type { RequestHandler } from "./$types";

export const GET: RequestHandler = async ({ url, locals }) => {
	const checkoutId = url.searchParams.get("checkout_id");
	if (!checkoutId) throw redirect(307, "/billing");

	try {
		const checkoutData = await getCheckout(checkoutId);
		const customerId = checkoutData.customer_id ?? null;
		const subscriptionId = checkoutData.subscription_id ?? null;
		const tenantId = safeTenantId(checkoutData.customer_metadata);
		const productId = checkoutData.products?.[0]?.id ?? null;
		const userId = locals.userId;

		if (!(productId && tenantId && customerId && subscriptionId && userId)) {
			throw redirect(307, "/billing?error=missing_data");
		}

		const ctx = await resolveUserContext(userId);
		if (ctx.membership?.tenantId !== tenantId) {
			throw redirect(307, "/billing?error=invalid");
		}

		const plan = findPlanByProductId(productId);
		await upsertSubscription({
			tenantId,
			customerId,
			subscriptionId,
			status: "active",
			planName: plan?.name ?? "Subscription",
			currentPeriodEnd: toIso(checkoutData.current_period_end),
			trialEnd: null,
		});

		throw redirect(307, "/admin?welcome=true");
	} catch (err) {
		if (isRedirect(err)) throw err;
		throw redirect(307, "/billing?error=payment_failed");
	}
};
