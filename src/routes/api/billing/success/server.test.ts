import { beforeEach, describe, expect, it, vi } from "vitest";
import { PLANS_META } from "#lib/config/plans.js";

const { mockGetCheckout, mockUpsert, mockResolveUserContext } = vi.hoisted(() => ({
	mockGetCheckout: vi.fn(),
	mockUpsert: vi.fn(),
	mockResolveUserContext: vi.fn(),
}));

vi.mock("$app/env/private", () => ({ POLAR_ACCESS_TOKEN: "test-token" }));
vi.mock("#lib/server/auth.js", () => ({ resolveUserContext: mockResolveUserContext }));
vi.mock("#lib/server/polar.js", async (importOriginal) => {
	const actual = await importOriginal<typeof import("#lib/server/polar.js")>();
	return { ...actual, getCheckout: mockGetCheckout, upsertSubscription: mockUpsert };
});

const { GET } = await import("./+server");

function get(url: string, userId: string | null = "u1") {
	return GET({
		url: new URL(url, "http://localhost"),
		locals: { userId },
	} as Parameters<typeof GET>[0]);
}

beforeEach(() => {
	vi.clearAllMocks();
	mockResolveUserContext.mockResolvedValue({ membership: { tenantId: "tenant_1" } });
});

describe("GET /api/billing/success", () => {
	it("redirects to billing when checkout_id is missing", async () => {
		await expect(get("/api/billing/success")).rejects.toMatchObject({
			status: 307,
			location: "/billing",
		});
	});

	it("redirects with missing_data when the checkout is incomplete", async () => {
		mockGetCheckout.mockResolvedValueOnce({ products: [] });
		await expect(get("/api/billing/success?checkout_id=chk_1")).rejects.toMatchObject({
			status: 307,
			location: "/billing?error=missing_data",
		});
		expect(mockUpsert).not.toHaveBeenCalled();
	});

	it("redirects when the checkout lookup fails", async () => {
		mockGetCheckout.mockRejectedValueOnce(new Error("boom"));
		await expect(get("/api/billing/success?checkout_id=chk_1")).rejects.toMatchObject({
			status: 307,
			location: "/billing?error=payment_failed",
		});
	});

	it("activates the subscription from a valid checkout", async () => {
		const pro = PLANS_META.find((plan) => plan.id === "pro");
		expect(pro).toBeDefined();
		mockGetCheckout.mockResolvedValueOnce({
			customer_id: "cust_1",
			subscription_id: "sub_1",
			customer_metadata: { tenant_id: "tenant_1" },
			products: [{ id: pro?.productId }],
			current_period_end: "2026-12-31T00:00:00.000Z",
		});

		await expect(get("/api/billing/success?checkout_id=chk_1")).rejects.toMatchObject({
			status: 307,
			location: "/admin?welcome=true",
		});
		expect(mockUpsert).toHaveBeenCalledWith({
			tenantId: "tenant_1",
			customerId: "cust_1",
			subscriptionId: "sub_1",
			status: "active",
			planName: "Pro",
			currentPeriodEnd: "2026-12-31T00:00:00.000Z",
			trialEnd: null,
		});
	});

	it("rejects a checkout belonging to another tenant", async () => {
		mockGetCheckout.mockResolvedValueOnce({
			customer_id: "cust_1",
			subscription_id: "sub_1",
			customer_metadata: { tenant_id: "tenant_1" },
			products: [{ id: "p" }],
		});
		mockResolveUserContext.mockResolvedValueOnce({ membership: { tenantId: "tenant_2" } });
		await expect(get("/api/billing/success?checkout_id=chk_1")).rejects.toMatchObject({
			status: 307,
			location: "/billing?error=invalid",
		});
		expect(mockUpsert).not.toHaveBeenCalled();
	});

	it("requires a signed-in user", async () => {
		mockGetCheckout.mockResolvedValueOnce({
			customer_id: "cust_1",
			subscription_id: "sub_1",
			customer_metadata: { tenant_id: "tenant_1" },
			products: [{ id: "p" }],
		});
		await expect(get("/api/billing/success?checkout_id=chk_1", null)).rejects.toMatchObject({
			status: 307,
			location: "/billing?error=missing_data",
		});
		expect(mockUpsert).not.toHaveBeenCalled();
	});
});
