import { defineEnvVars } from "@sveltejs/kit/env";
import { z } from "zod";

const httpUrl = z.string().refine((value) => {
	if (!z.url().safeParse(value).success) return false;
	const protocol = new URL(value).protocol;
	return protocol === "http:" || protocol === "https:";
}, "must be a valid http(s) URL");

const postgresUrl = z
	.string()
	.refine(
		(value) => z.url().safeParse(value).success && /^postgres(?:ql)?:\/\//i.test(value),
		"must be a valid PostgreSQL URL",
	);

// Empty values in a local .env file are treated as unset.
const optionalUrl = (schema: z.ZodString) => z.union([z.literal(""), schema]).optional();

export const variables = defineEnvVars({
	// Read by svelte-clerk through $app/env; SvelteKit 3 only exposes vars declared here.
	PUBLIC_CLERK_PUBLISHABLE_KEY: { public: true, schema: z.string().optional() },
	CLERK_SECRET_KEY: { schema: z.string().optional() },
	PUBLIC_SENTRY_DSN: { public: true, schema: optionalUrl(httpUrl) },
	PUBLIC_VERCEL_ENV: { public: true, schema: z.string().optional() },
	PUBLIC_NODE_ENV: { public: true, schema: z.string().optional() },
	POLAR_WEBHOOK_SECRET: { schema: z.string().optional() },
	ORIGIN: { schema: optionalUrl(httpUrl) },
	RESEND_API_KEY: { schema: z.string().optional() },
	EMAIL_FROM: { schema: z.string().optional() },
	POLAR_ACCESS_TOKEN: { schema: z.string().optional() },
	UPSTASH_REDIS_REST_URL: { schema: optionalUrl(httpUrl) },
	UPSTASH_REDIS_REST_TOKEN: { schema: z.string().optional() },
	BOOKING_TOKEN_SECRET: { schema: z.string().optional() },
	DATABASE_URL: { schema: optionalUrl(postgresUrl) },
});
