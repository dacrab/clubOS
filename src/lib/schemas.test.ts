import { describe, expect, it } from "vitest";
import {
	BookingFormSchema,
	OnboardingBodySchema,
	OrderCreateFilterSchema,
	ProductFormSchema,
	parseBookingDetails,
	parseTenantSettings,
	TenantSettingsSchema,
} from "./schemas";

const validBooking = {
	type: "birthday",
	customerName: "Ada",
	customerPhone: "",
	customerEmail: "",
	startsAt: "2026-01-02T15:00:00.000Z",
	endsAt: "2026-01-02T18:00:00.000Z",
};

describe("parseTenantSettings", () => {
	it("accepts partial valid settings and preserves unknown keys", () => {
		expect(parseTenantSettings({ currency_code: "USD", custom: true })).toEqual({
			currency_code: "USD",
			custom: true,
		});
	});

	it("rejects malformed JSONB values", () => {
		expect(() => parseTenantSettings({ currency_code: "BTC" })).toThrow();
		expect(() => parseTenantSettings({ low_stock_threshold: "5" })).toThrow();
		expect(() => parseTenantSettings(null)).toThrow();
	});

	it("accepts a full settings object", () => {
		const full = {
			currency_code: "GBP",
			date_format: "YYYY-MM-DD",
			time_format: "12h",
			low_stock_threshold: 5,
			coupons_value: 3,
			football_fields_count: 4,
			appointment_buffer_min: 30,
			prevent_overlaps: false,
			birthday_duration_min: 120,
			football_duration_min: 90,
		} as const;
		expect(TenantSettingsSchema.parse(full)).toEqual(full);
	});

	it("rejects malformed settings updates", () => {
		expect(TenantSettingsSchema.safeParse({ prevent_overlaps: "yes" }).success).toBe(false);
	});
});

describe("parseBookingDetails", () => {
	it("accepts known details and defaults null to an empty object", () => {
		expect(parseBookingDetails({ num_players: 10, field_number: "2" })).toEqual({
			num_players: 10,
			field_number: "2",
		});
		expect(parseBookingDetails(null)).toEqual({});
	});

	it("rejects malformed stored details", () => {
		expect(() => parseBookingDetails({ num_players: "ten" })).toThrow();
		expect(() => parseBookingDetails("nope")).toThrow();
	});
});

describe("BookingFormSchema", () => {
	it("normalizes blank optional fields and dates", () => {
		const parsed = BookingFormSchema.parse(validBooking);
		expect(parsed.customerPhone).toBeNull();
		expect(parsed.customerEmail).toBeNull();
		expect(parsed.startsAt).toBeInstanceOf(Date);
		expect(parsed.details).toEqual({});
	});

	it("rejects malformed booking details and invalid dates", () => {
		expect(
			BookingFormSchema.safeParse({ ...validBooking, details: { num_children: "many" } }).success,
		).toBe(false);
		expect(BookingFormSchema.safeParse({ ...validBooking, startsAt: "nope" }).success).toBe(false);
	});

	it("rejects bookings that end before or at their start", () => {
		expect(
			BookingFormSchema.safeParse({
				...validBooking,
				endsAt: validBooking.startsAt,
			}).success,
		).toBe(false);
		expect(
			BookingFormSchema.safeParse({ ...validBooking, endsAt: "2026-01-02T14:00:00.000Z" }).success,
		).toBe(false);
	});
});

describe("OnboardingBodySchema", () => {
	it("accepts nullable optional contact fields sent by the onboarding form", () => {
		const parsed = OnboardingBodySchema.safeParse({
			tenant: { name: "Demo", slug: null },
			facility: {
				name: "Main",
				address: null,
				phone: null,
				email: null,
				timezone: null,
			},
		});
		expect(parsed.success).toBe(true);
	});
});

describe("ProductFormSchema", () => {
	it("defaults optional product fields", () => {
		expect(ProductFormSchema.parse({ name: "Coffee", price: 2.5 })).toEqual({
			name: "Coffee",
			description: null,
			price: 2.5,
			stockQuantity: 0,
			categoryId: null,
			imageUrl: null,
		});
	});

	it("rejects negative prices", () => {
		expect(ProductFormSchema.safeParse({ name: "Coffee", price: -1 }).success).toBe(false);
	});
});

describe("OrderCreateFilterSchema", () => {
	it("requires at least one positive-quantity item", () => {
		expect(
			OrderCreateFilterSchema.safeParse({
				sessionId: "550e8400-e29b-41d4-a716-446655440000",
				items: [],
			}).success,
		).toBe(false);
		expect(
			OrderCreateFilterSchema.safeParse({
				sessionId: "550e8400-e29b-41d4-a716-446655440000",
				items: [{ productId: "p1", quantity: 0, isTreat: true }],
			}).success,
		).toBe(false);
	});
});
