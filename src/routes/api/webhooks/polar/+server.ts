import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { findPlanByProductId } from "#lib/config/plans.js";
import { safeTenantId, toIso, upsertSubscription, validateStatus } from "#lib/server/polar.js";
import { POLAR_WEBHOOK_SECRET } from "$app/env/private";
import type { RequestHandler } from "./$types";

function verifySignature(payload: string, header: string, secret: string): boolean {
	const parts: Record<string, string> = {};
	for (const part of header.split(",")) {
		const [key, ...rest] = part.split("=");
		if (key) parts[key] = rest.join("=");
	}
	const timestamp = parts["t"];
	const sig = parts["v1"];
	if (!(timestamp && sig)) return false;
	const ts = Number(timestamp);
	if (!Number.isFinite(ts) || Math.abs(Date.now() / 1000 - ts) > 300) return false;

	const expected = createHmac("sha256", secret).update(`${timestamp}.${payload}`).digest("hex");
	const a = Buffer.from(expected);
	const b = Buffer.from(sig);
	return a.length === b.length && timingSafeEqual(a, b);
}

const EventDataSchema = z.object({
	id: z.string().nullish(),
	status: z.string().nullish(),
	customer_id: z.string().nullish(),
	subscription_id: z.string().nullish(),
	product_id: z.string().nullish(),
	customer_metadata: z.unknown().optional(),
	products: z.array(z.object({ id: z.string().nullish() })).optional(),
	current_period_end: z.unknown().optional(),
});

type EventData = z.infer<typeof EventDataSchema>;

const EventSchema = z.object({
	type: z.string().nullish(),
	data: EventDataSchema.nullish(),
});

async function syncSubscription(
	data: EventData,
	status: string,
	subscriptionId: string,
	productId?: string | null,
): Promise<void> {
	const tenantId = safeTenantId(data.customer_metadata);
	if (!tenantId) return;
	await upsertSubscription({
		tenantId,
		customerId: data.customer_id ?? "",
		subscriptionId,
		status: validateStatus(status),
		planName: findPlanByProductId(productId)?.name ?? "Subscription",
		currentPeriodEnd: toIso(data.current_period_end),
		trialEnd: null,
	});
}

/** Parse a signature-verified webhook body; null means malformed (ack, no retry). */
function parseEvent(body: string): { type: string | null; data: EventData } | null {
	let event: unknown;
	try {
		event = JSON.parse(body);
	} catch {
		return null;
	}
	const parsed = EventSchema.safeParse(event);
	if (!parsed.success) return null;
	return { type: parsed.data.type ?? null, data: parsed.data.data ?? {} };
}

async function applyEvent(type: string | null, data: EventData): Promise<void> {
	if (type === "checkout.created" || type === "checkout.updated") {
		if (data.status === "succeeded" && data.subscription_id) {
			await syncSubscription(data, "active", data.subscription_id, data.products?.[0]?.id ?? null);
		}
		return;
	}

	if (!data.id) return;
	if (type === "subscription.active" || type === "subscription.updated") {
		await syncSubscription(data, data.status ?? "active", data.id, data.product_id);
	} else if (type === "subscription.canceled" || type === "subscription.revoked") {
		await syncSubscription(data, "canceled", data.id);
	}
}

export const POST: RequestHandler = async ({ request }) => {
	const secret = POLAR_WEBHOOK_SECRET;
	if (!secret) {
		return Response.json({ error: "Polar webhook secret not configured" }, { status: 500 });
	}

	const body = await request.text();
	const sig = request.headers.get("webhook-signature") ?? "";
	if (!verifySignature(body, sig, secret)) {
		return Response.json({ error: "Invalid signature" }, { status: 400 });
	}

	const event = parseEvent(body);
	if (event) await applyEvent(event.type, event.data);

	return Response.json({ received: true });
};
