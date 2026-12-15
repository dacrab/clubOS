import { z } from "zod";
import { PLANS_META } from "#lib/config/plans.js";
import { safeTenantId, toIso, upsertSubscription, validateStatus } from "#lib/server/polar.js";
import { POLAR_WEBHOOK_SECRET } from "$app/env/private";
import type { RequestHandler } from "./$types";

const enc = new TextEncoder();
const toHex = (buf: ArrayBuffer): string =>
	Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");

function constantTimeEqual(a: string, b: string): boolean {
	if (a.length !== b.length) return false;
	let diff = 0;
	for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
	return diff === 0;
}

async function verifySignature(payload: string, header: string, secret: string): Promise<boolean> {
	const parts: Record<string, string> = {};
	for (const part of header.split(",")) {
		const [key, ...rest] = part.split("=");
		if (key) parts[key] = rest.join("=");
	}
	const { t: timestamp, v1: sig } = parts;
	if (!(timestamp && sig)) return false;
	const ts = Number(timestamp);
	if (!Number.isFinite(ts) || Math.abs(Date.now() / 1000 - ts) > 300) return false;

	const key = await crypto.subtle.importKey(
		"raw",
		enc.encode(secret),
		{ name: "HMAC", hash: "SHA-256" },
		false,
		["sign"],
	);
	const signed = await crypto.subtle.sign("HMAC", key, enc.encode(`${timestamp}.${payload}`));
	return constantTimeEqual(toHex(signed), sig);
}

const ProductSchema = z.object({ id: z.string().nullish() });

const EventDataSchema = z.object({
	id: z.string().nullish(),
	status: z.string().nullish(),
	customer_id: z.string().nullish(),
	subscription_id: z.string().nullish(),
	product_id: z.string().nullish(),
	customer_metadata: z.unknown().optional(),
	products: z.array(ProductSchema).optional(),
	current_period_end: z.unknown().optional(),
});

type EventData = z.infer<typeof EventDataSchema>;

const EventSchema = z.object({
	type: z.string().nullish(),
	data: EventDataSchema.nullish(),
});

function firstProductId(products: EventData["products"]): string | null {
	return products?.[0]?.id ?? null;
}

async function syncSubscription(
	tenantId: string,
	args: {
		customerId?: string | undefined;
		subscriptionId?: string | undefined;
		status: string;
		planName?: string | undefined;
		currentPeriodEnd?: string | null | undefined;
	},
): Promise<void> {
	await upsertSubscription({
		tenantId,
		customerId: args.customerId ?? "",
		subscriptionId: args.subscriptionId ?? "",
		status: validateStatus(args.status),
		planName: args.planName ?? "Subscription",
		currentPeriodEnd: args.currentPeriodEnd ?? null,
		trialEnd: null,
	});
}

async function handleCheckoutEvent(data: EventData): Promise<void> {
	const status = data.status;
	const subId = data.subscription_id;
	if (!(status === "succeeded" && subId)) return;
	const tenantId = safeTenantId(data.customer_metadata);
	if (!tenantId) return;

	const productId = firstProductId(data.products);
	const plan = productId ? PLANS_META.find((p) => p.productId === productId) : undefined;
	await syncSubscription(tenantId, {
		customerId: data.customer_id ?? undefined,
		subscriptionId: subId,
		status: "active",
		planName: plan?.name,
		currentPeriodEnd: toIso(data.current_period_end),
	});
}

async function handleSubscriptionUpdated(data: EventData): Promise<void> {
	const tenantId = safeTenantId(data.customer_metadata);
	if (!tenantId) return;

	const productId = data.product_id;
	const plan = productId ? PLANS_META.find((p) => p.productId === productId) : undefined;
	await syncSubscription(tenantId, {
		customerId: data.customer_id ?? undefined,
		subscriptionId: data.id ?? undefined,
		status: data.status ?? "active",
		planName: plan?.name,
		currentPeriodEnd: toIso(data.current_period_end),
	});
}

async function handleSubscriptionCanceled(data: EventData): Promise<void> {
	const tenantId = safeTenantId(data.customer_metadata);
	if (!tenantId) return;

	await syncSubscription(tenantId, {
		customerId: data.customer_id ?? undefined,
		subscriptionId: data.id ?? undefined,
		status: "canceled",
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
	if (!parsed.success) return { type: null, data: {} };
	return { type: parsed.data.type ?? null, data: parsed.data.data ?? {} };
}

export const POST: RequestHandler = async ({ request }) => {
	const secret = POLAR_WEBHOOK_SECRET;
	if (!secret) {
		return Response.json({ error: "Polar webhook secret not configured" }, { status: 500 });
	}

	const body = await request.text();
	const sig = request.headers.get("webhook-signature") ?? "";
	if (!(await verifySignature(body, sig, secret))) {
		return Response.json({ error: "Invalid signature" }, { status: 400 });
	}

	// The signature is verified above, so a malformed body can only be a
	// Polar-side issue; ack it so Polar does not retry-loop.
	const event = parseEvent(body);
	if (!event) return Response.json({ received: true });

	switch (event.type) {
		case "checkout.created":
		case "checkout.updated":
			await handleCheckoutEvent(event.data);
			break;
		case "subscription.active":
		case "subscription.updated":
			await handleSubscriptionUpdated(event.data);
			break;
		case "subscription.canceled":
		case "subscription.revoked":
			await handleSubscriptionCanceled(event.data);
			break;
	}

	return Response.json({ received: true });
};
