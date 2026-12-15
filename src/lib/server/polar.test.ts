import { describe, expect, it } from "vitest";
import type { subscriptions } from "#lib/db/schema/subscriptions.js";
import { isActive, safeTenantId, toIso, validateStatus } from "./polar";

type Sub = typeof subscriptions.$inferSelect;

function sub(overrides: Partial<Sub>): Sub {
	return {
		id: "id",
		tenantId: "tenant",
		polarCustomerId: null,
		polarSubscriptionId: null,
		status: "active",
		planName: null,
		currentPeriodEnd: null,
		trialEnd: null,
		createdAt: new Date(),
		updatedAt: new Date(),
		...overrides,
	};
}

describe("isActive", () => {
	it("returns false for null", () => {
		expect(isActive(null)).toBe(false);
	});

	it("returns false for non-active / non-trialing status", () => {
		expect(isActive(sub({ status: "past_due" }))).toBe(false);
		expect(isActive(sub({ status: "canceled" }))).toBe(false);
		expect(isActive(sub({ status: "unpaid" }))).toBe(false);
	});

	it("returns true for 'active' with a future currentPeriodEnd", () => {
		const future = new Date(Date.now() + 86400000);
		expect(isActive(sub({ currentPeriodEnd: future }))).toBe(true);
	});

	it("returns true for 'trialing' with a future trialEnd", () => {
		const future = new Date(Date.now() + 86400000);
		expect(isActive(sub({ status: "trialing", trialEnd: future }))).toBe(true);
	});

	it("returns false for 'active' with an expired currentPeriodEnd", () => {
		const past = new Date(Date.now() - 86400000);
		expect(isActive(sub({ currentPeriodEnd: past }))).toBe(false);
	});

	it("returns false for 'trialing' with an expired trialEnd", () => {
		const past = new Date(Date.now() - 86400000);
		expect(isActive(sub({ status: "trialing", trialEnd: past }))).toBe(false);
	});

	it("returns false when no end dates are set", () => {
		expect(isActive(sub({ status: "active", currentPeriodEnd: null, trialEnd: null }))).toBe(false);
	});
});

describe("polar helpers", () => {
	it("fails closed for unknown subscription statuses", () => {
		expect(validateStatus("active")).toBe("active");
		expect(validateStatus("something_new")).toBe("canceled");
	});

	it("extracts tenant ids only from valid metadata objects", () => {
		expect(safeTenantId({ tenant_id: "t1", extra: 1 })).toBe("t1");
		expect(safeTenantId({ tenant_id: 123 })).toBeNull();
		expect(safeTenantId(null)).toBeNull();
		expect(safeTenantId(["t1"])).toBeNull();
	});

	it("normalizes valid ISO strings and rejects invalid input", () => {
		expect(toIso("2026-01-02T03:04:05Z")).toBe("2026-01-02T03:04:05.000Z");
		expect(toIso("not-a-date")).toBeNull();
		expect(toIso(123)).toBeNull();
	});
});
