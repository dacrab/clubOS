import { z } from "zod";
import { getDb } from "#lib/db/client.js";
import { subscriptions } from "#lib/db/schema/subscriptions.js";
import { SUBSCRIPTION_STATUSES, type SubscriptionStatus } from "#lib/types/database.js";
import { asRecord } from "#lib/utils/helpers.js";
import { POLAR_ACCESS_TOKEN } from "$app/env/private";

const POLAR_BASE = "https://api.polar.sh/v1";

function toTimestamp(value: Date | string | null): number | null {
	if (!value) return null;
	const ms = typeof value === "string" ? new Date(value).getTime() : value.getTime();
	return Number.isNaN(ms) ? null : ms;
}

function polarToken(): string {
	const token = POLAR_ACCESS_TOKEN;
	if (!token) throw new Error("POLAR_ACCESS_TOKEN is not set");
	return token;
}

let _polarHeaders: Record<string, string> | undefined;
function polarHeaders(): Record<string, string> {
	if (!_polarHeaders) {
		_polarHeaders = {
			Authorization: `Bearer ${polarToken()}`,
			"Content-Type": "application/json",
		};
	}
	return _polarHeaders;
}

const PolarErrorSchema = z.object({
	detail: z.array(z.object({ msg: z.string().optional() })).optional(),
	error: z.string().optional(),
});

async function polarRequest(path: string, init: RequestInit): Promise<unknown> {
	const res = await fetch(`${POLAR_BASE}${path}`, init);
	const data: unknown = await res.json();
	if (!res.ok) {
		const err = PolarErrorSchema.safeParse(data);
		const msg = err.success
			? err.data.detail?.[0]?.msg || err.data.error || "Polar API error"
			: "Polar API error";
		throw new Error(msg);
	}
	return data;
}

function polarPost(path: string, body: Record<string, unknown>): Promise<unknown> {
	return polarRequest(path, {
		method: "POST",
		headers: polarHeaders(),
		body: JSON.stringify(body),
	});
}

function polarGet(path: string): Promise<unknown> {
	return polarRequest(path, { headers: { Authorization: `Bearer ${polarToken()}` } });
}

// Polar's success payloads are external contracts; validate instead of casting.
const CheckoutResponse = z.object({ url: z.url() });

export async function createCheckout(args: {
	productId: string;
	email: string;
	userId: string;
	tenantId?: string | undefined;
	successUrl: string;
	cancelUrl: string;
}): Promise<{ url: string }> {
	const data = await polarPost("/checkouts/", {
		products: [args.productId],
		customer_email: args.email,
		customer_metadata: {
			user_id: args.userId,
			...(args.tenantId ? { tenant_id: args.tenantId } : {}),
		},
		success_url: args.successUrl,
		cancel_url: args.cancelUrl,
	});
	const parsed = CheckoutResponse.safeParse(data);
	if (!parsed.success) {
		throw new Error(`Polar checkout response invalid: ${parsed.error.message}`);
	}
	return parsed.data;
}

const PolarCheckoutSchema = z.object({
	customer_id: z.string().nullish(),
	subscription_id: z.string().nullish(),
	customer_metadata: z.unknown().optional(),
	products: z.array(z.object({ id: z.string().nullish() })).optional(),
	current_period_end: z.unknown().optional(),
});

type PolarCheckout = z.infer<typeof PolarCheckoutSchema>;

export async function getCheckout(checkoutId: string): Promise<PolarCheckout> {
	const parsed = PolarCheckoutSchema.safeParse(await polarGet(`/checkouts/${checkoutId}`));
	if (!parsed.success) {
		throw new Error(`Polar checkout response invalid: ${parsed.error.message}`);
	}
	return parsed.data;
}

/** Unknown statuses fail closed so an unrecognized Polar status never grants access. */
export function validateStatus(s: string): SubscriptionStatus {
	return SUBSCRIPTION_STATUSES.find((status) => status === s) ?? "canceled";
}

export function safeTenantId(val: unknown): string | null {
	const record = asRecord(val);
	return record && typeof record["tenant_id"] === "string" ? record["tenant_id"] : null;
}

export function toIso(value: unknown): string | null {
	if (typeof value !== "string") return null;
	const ms = Date.parse(value);
	return Number.isNaN(ms) ? null : new Date(ms).toISOString();
}

export function isActive(sub: typeof subscriptions.$inferSelect | null): boolean {
	if (!sub) return false;
	if (sub.status !== "trialing" && sub.status !== "active") return false;
	const now = Date.now();
	const periodEnd = toTimestamp(sub.currentPeriodEnd);
	const trialEnd = toTimestamp(sub.trialEnd);
	return (periodEnd !== null && periodEnd > now) || (trialEnd !== null && trialEnd > now);
}

export async function upsertSubscription(args: {
	tenantId: string;
	customerId: string;
	subscriptionId: string;
	status: SubscriptionStatus;
	planName: string;
	currentPeriodEnd: string | null;
	trialEnd: string | null;
}): Promise<void> {
	const { tenantId, customerId, subscriptionId, status, planName, currentPeriodEnd, trialEnd } =
		args;
	const db = getDb();
	await db
		.insert(subscriptions)
		.values({
			tenantId,
			polarCustomerId: customerId,
			polarSubscriptionId: subscriptionId,
			status: validateStatus(status),
			planName,
			currentPeriodEnd: currentPeriodEnd ? new Date(currentPeriodEnd) : null,
			trialEnd: trialEnd ? new Date(trialEnd) : null,
		})
		.onConflictDoUpdate({
			target: subscriptions.tenantId,
			set: {
				polarCustomerId: customerId,
				polarSubscriptionId: subscriptionId,
				status: validateStatus(status),
				planName,
				currentPeriodEnd: currentPeriodEnd ? new Date(currentPeriodEnd) : null,
				trialEnd: trialEnd ? new Date(trialEnd) : null,
			},
		});
}
