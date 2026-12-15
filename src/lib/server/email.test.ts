import { describe, expect, it } from "vitest";
import { buildBookingEmailHtml, buildBookingEmailLines } from "./email";

describe("buildBookingEmailLines", () => {
	const booking = {
		customerName: "Ada",
		customerPhone: null,
		startsAt: "2026-01-02T15:00:00.000Z",
		type: "birthday",
		notes: null,
	};

	it("formats missing phone and notes", () => {
		const lines = buildBookingEmailLines(booking, "UTC");
		expect(lines).toContain("Customer: Ada");
		expect(lines).toContain("Phone: —");
		expect(lines).toContain("Type: birthday");
		expect(lines.some((line) => line.startsWith("Notes:"))).toBe(false);
	});

	it("includes notes and phone when present", () => {
		const lines = buildBookingEmailLines(
			{ ...booking, customerPhone: "123", notes: "Bring cake" },
			"UTC",
		);
		expect(lines).toContain("Phone: 123");
		expect(lines).toContain("Notes: Bring cake");
	});
});

describe("buildBookingEmailHtml", () => {
	it("escapes user-controlled content and CTA values", () => {
		const html = buildBookingEmailHtml(
			"<script>alert(1)</script>",
			['<img src=x onerror="alert(1)">'],
			"https://example.com/?a=1&b=<tag>",
			"<b>Manage</b>",
		);
		expect(html).not.toContain("<script>");
		expect(html).not.toContain("<img");
		expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
		expect(html).toContain('href="https://example.com/?a=1&amp;b=&lt;tag&gt;"');
		expect(html).toContain("&lt;b&gt;Manage&lt;/b&gt;");
	});

	it("omits the CTA row when URL or label is missing", () => {
		const html = buildBookingEmailHtml("Heading", ["Line"], null, "Manage");
		expect(html).not.toContain("<a href=");
	});
});
