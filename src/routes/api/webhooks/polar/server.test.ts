import { createHmac } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PLANS_META } from "#lib/config/plans.js";

const { envState, mockUpsert } = vi.hoisted(() => ({
	envState: { secret: "test-secret", token: "test-token" },
	mockUpsert: vi.fn(),
}));

vi.mock("$app/env/private", () => ({
	get POLAR_WEBHOOK_SECRET() {
		return envState.secret;
	},
	get POLAR_ACCESS_TOKEN() {
		return envState.token;
	},
}));

vi.mock("#lib/server/polar.js", async (importOriginal) => {
	const actual = await importOriginal<typeof import("#lib/server/polar.js")>();
	return { ...actual, upsertSubscription: mockUpsert };
});

const { POST } = await import("./+server");

const SECRET = "test-secret";

function sign(body: string, timestamp = Math.floor(Date.now() / 1000)): string {
	const signature = createHmac("sha256", SECRET).update(`${timestamp}.${body}`).digest("hex");
	return `t=${timestamp},v1=${signature}`;
}

async function post(body: string, signature?: string): Promise<Response> {
	const headers: Record<string, string> = {};
	if (signature !== undefined) headers["webhook-signature"] = signature;
	return POST({
		request: new Request("http://localhost/api/webhooks/polar", {
			method: "POST",
			headers,
			body,
		}),
	} as Parameters<typeof POST>[0]);
}

beforeEach(() => {
	vi.clearAllMocks();
	envState.secret = SECRET;
});

describe("POST /api/webhooks/polar", () => {
	it("returns 500 when the webhook secret is not configured", async () => {
		envState.secret = "";
		const body = "{}";
		expect((await post(body, sign(body))).status).toBe(500);
	});

	it("rejects missing or invalid signatures", async () => {
		const body = "{}";
		expect((await post(body)).status).toBe(400);
		expect((await post(body, sign(body))).status).toBe(200);
		expect((await post(`${body} `, sign(body))).status).toBe(400);
	});

	it("rejects stale or non-numeric timestamps", async () => {
		const body = "{}";
		expect((await post(body, sign(body, Math.floor(Date.now() / 1000) - 400))).status).toBe(400);
		const nonNumeric = createHmac("sha256", SECRET).update(`abc.${body}`).digest("hex");
		expect((await post(body, `t=abc,v1=${nonNumeric}`)).status).toBe(400);
	});

	it("acknowledges signed malformed JSON without retrying", async () => {
		const body = "not json";
		const res = await post(body, sign(body));
		expect(res.status).toBe(200);
		expect(await res.json()).toEqual({ received: true });
		expect(mockUpsert).not.toHaveBeenCalled();
	});

	it("cancels the subscription for subscription.canceled", async () => {
		const body = JSON.stringify({
			type: "subscription.canceled",
			data: {
				id: "sub_1",
				customer_id: "cust_1",
				customer_metadata: { tenant_id: "tenant_1" },
			},
		});
		const res = await post(body, sign(body));
		expect(res.status).toBe(200);
		expect(mockUpsert).toHaveBeenCalledWith({
			tenantId: "tenant_1",
			customerId: "cust_1",
			subscriptionId: "sub_1",
			status: "canceled",
			planName: "Subscription",
			currentPeriodEnd: null,
			trialEnd: null,
		});
	});

	it("activates the subscription for a succeeded checkout", async () => {
		const pro = PLANS_META.find((plan) => plan.id === "pro");
		expect(pro).toBeDefined();
		const body = JSON.stringify({
			type: "checkout.updated",
			data: {
				status: "succeeded",
				subscription_id: "sub_2",
				customer_id: "cust_2",
				customer_metadata: { tenant_id: "tenant_2" },
				products: [{ id: pro?.productId }],
				current_period_end: "2026-12-31T00:00:00.000Z",
			},
		});
		const res = await post(body, sign(body));
		expect(res.status).toBe(200);
		expect(mockUpsert).toHaveBeenCalledWith({
			tenantId: "tenant_2",
			customerId: "cust_2",
			subscriptionId: "sub_2",
			status: "active",
			planName: "Pro",
			currentPeriodEnd: "2026-12-31T00:00:00.000Z",
			trialEnd: null,
		});
	});

	it("ignores events with malformed data or unknown types", async () => {
		const malformed = JSON.stringify({
			type: "subscription.updated",
			data: { product_id: 123 },
		});
		expect((await post(malformed, sign(malformed))).status).toBe(200);

		const unknown = JSON.stringify({ type: "something.else", data: {} });
		expect((await post(unknown, sign(unknown))).status).toBe(200);
		expect(mockUpsert).not.toHaveBeenCalled();
	});
});
