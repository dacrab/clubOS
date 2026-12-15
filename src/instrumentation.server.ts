import * as Sentry from "@sentry/sveltekit";

if (process.env["SENTRY_DSN"]) {
	Sentry.init({
		dsn: process.env["SENTRY_DSN"],
		environment: process.env["VERCEL_ENV"] || process.env["NODE_ENV"] || "development",
		tracesSampleRate: 0.1,
	});
}
