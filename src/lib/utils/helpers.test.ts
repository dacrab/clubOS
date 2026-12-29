import { describe, expect, it } from "vitest";
import type { OrderItemView } from "#lib/types/database.js";
import {
	escapeLike,
	getActiveOrderItems,
	getBookingStatusBadgeVariant,
	getRoleBadgeVariant,
	shortId,
	uuidPrefixRange,
} from "./helpers";

describe("getRoleBadgeVariant", () => {
	it.each([
		["owner", "destructive"],
		["admin", "default"],
		["manager", "secondary"],
		["staff", "outline"],
	] as const)("maps %s -> %s", (role, variant) => {
		expect(getRoleBadgeVariant(role)).toBe(variant);
	});

	it("defaults to outline for undefined role", () => {
		expect(getRoleBadgeVariant(undefined)).toBe("outline");
	});
});

describe("getBookingStatusBadgeVariant", () => {
	it.each([
		["confirmed", "success"],
		["canceled", "destructive"],
		["no_show", "warning"],
		["pending", "secondary"],
		["completed", "secondary"],
	] as const)("maps %s -> %s", (status, variant) => {
		expect(getBookingStatusBadgeVariant(status)).toBe(variant);
	});

	it("defaults to secondary for undefined status", () => {
		expect(getBookingStatusBadgeVariant(undefined)).toBe("secondary");
	});
});

describe("shortId", () => {
	it("returns the first 8 characters", () => {
		expect(shortId("abcdef1234567890")).toBe("abcdef12");
	});

	it("handles ids shorter than 8 characters", () => {
		expect(shortId("abc")).toBe("abc");
	});
});

describe("escapeLike", () => {
	it("escapes SQL LIKE wildcards and backslashes", () => {
		expect(escapeLike("50%_off\\")).toBe("50\\%\\_off\\\\");
	});
});

describe("uuidPrefixRange", () => {
	it("builds an inclusive range for a hex prefix", () => {
		expect(uuidPrefixRange("abc")).toEqual({
			lower: "abc00000-0000-0000-0000-000000000000",
			upper: "abcfffff-ffff-ffff-ffff-ffffffffffff",
		});
	});

	it("normalizes uppercase and dashes", () => {
		const full = "12345678-1234-4321-abcd-1234567890ab";
		expect(uuidPrefixRange(full.toUpperCase())).toEqual({ lower: full, upper: full });
	});

	it("rejects input that cannot match a UUID", () => {
		expect(uuidPrefixRange("xyz")).toBeNull();
		expect(uuidPrefixRange("   ")).toBeNull();
		expect(uuidPrefixRange("a".repeat(33))).toBeNull();
	});
});

describe("getActiveOrderItems", () => {
	const item = (id: string, isDeleted: boolean): OrderItemView => ({
		id,
		quantity: 1,
		unitPrice: 1,
		lineTotal: 1,
		isTreat: false,
		isDeleted,
		productRef: { id, name: id },
	});

	it("filters out soft-deleted items", () => {
		const items = [item("a", false), item("b", true), item("c", false)];
		expect(getActiveOrderItems(items).map((i) => i.id)).toEqual(["a", "c"]);
	});

	it("returns an empty array for null input", () => {
		expect(getActiveOrderItems(null)).toEqual([]);
	});
});
