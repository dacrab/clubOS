// @vitest-environment node
import { describe, expect, it } from "vitest";
import { variables } from "./env";

function validate(name: keyof typeof variables, input: string | undefined): boolean {
	const result = variables[name].schema["~standard"].validate(input);
	return !("issues" in result && result.issues !== undefined);
}

describe("env schemas", () => {
	it("accepts empty or unset optional values", () => {
		expect(validate("DATABASE_URL", undefined)).toBe(true);
		expect(validate("DATABASE_URL", "")).toBe(true);
		expect(validate("ORIGIN", undefined)).toBe(true);
		expect(validate("UPSTASH_REDIS_REST_URL", "")).toBe(true);
		expect(validate("PUBLIC_SENTRY_DSN", undefined)).toBe(true);
	});

	it("accepts valid URLs and secrets", () => {
		expect(validate("DATABASE_URL", "postgresql://user:pass@host:5432/db")).toBe(true);
		expect(validate("ORIGIN", "https://clubos.example")).toBe(true);
		expect(validate("UPSTASH_REDIS_REST_URL", "https://example.upstash.io")).toBe(true);
		expect(validate("PUBLIC_SENTRY_DSN", "https://key@sentry.io/123")).toBe(true);
		expect(validate("BOOKING_TOKEN_SECRET", "secret")).toBe(true);
		expect(validate("PUBLIC_CLERK_PUBLISHABLE_KEY", "pk_test_abc")).toBe(true);
		expect(validate("CLERK_SECRET_KEY", "sk_test_abc")).toBe(true);
	});

	it("rejects malformed URLs", () => {
		expect(validate("DATABASE_URL", "not-a-url")).toBe(false);
		expect(validate("DATABASE_URL", "mysql://user:pass@host/db")).toBe(false);
		expect(validate("ORIGIN", "not-a-url")).toBe(false);
		expect(validate("ORIGIN", "ftp://example.com")).toBe(false);
		expect(validate("UPSTASH_REDIS_REST_URL", "not-a-url")).toBe(false);
		expect(validate("PUBLIC_SENTRY_DSN", "not-a-url")).toBe(false);
	});
});
