import { clerkClient } from "svelte-clerk/server";
import { isAdminRole } from "#lib/config/auth.js";
import { findPlanById } from "#lib/config/plans.js";
import { CheckoutBodySchema } from "#lib/schemas.js";
import { resolveUserContext } from "#lib/server/auth.js";
import { parseJsonBody } from "#lib/server/http.js";
import { createCheckout } from "#lib/server/polar.js";
import { ORIGIN } from "$app/env/private";
import type { RequestHandler } from "./$types";

export const POST: RequestHandler = async ({ request, locals, url }) => {
	const userId = locals.userId;
	if (!userId) return Response.json({ error: "Unauthorized" }, { status: 401 });

	const parsed = CheckoutBodySchema.safeParse(await parseJsonBody(request));
	if (!parsed.success) return Response.json({ error: "Invalid request body" }, { status: 400 });

	const plan = findPlanById(parsed.data.planId);
	if (!plan) return Response.json({ error: "Invalid plan" }, { status: 400 });

	const ctx = await resolveUserContext(userId);
	if (!(ctx.membership && isAdminRole(ctx.membership.role)))
		return Response.json({ error: "Forbidden" }, { status: 403 });

	// Checkout still works without a prefilled customer email.
	const email = await clerkClient.users
		.getUser(userId)
		.then((user) => user.emailAddresses[0]?.emailAddress ?? "")
		.catch(() => "");

	try {
		// Configured ORIGIN wins; otherwise the request URL (never raw headers).
		const base = ORIGIN || url.origin;
		const checkout = await createCheckout({
			productId: plan.productId,
			email,
			userId,
			tenantId: ctx.membership.tenantId,
			successUrl: `${base}/api/billing/success?checkout_id={CHECKOUT_ID}`,
			cancelUrl: `${base}/billing`,
		});

		return Response.json({ url: checkout.url });
	} catch (err) {
		return Response.json(
			{ error: err instanceof Error ? err.message : "Payment setup failed" },
			{ status: 500 },
		);
	}
};
