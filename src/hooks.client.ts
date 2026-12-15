import * as Sentry from "@sentry/sveltekit";
import type { HandleClientError } from "@sveltejs/kit/hooks";
import { PUBLIC_NODE_ENV, PUBLIC_SENTRY_DSN, PUBLIC_VERCEL_ENV } from "$app/env/public";

if (PUBLIC_SENTRY_DSN) {
	Sentry.init({
		dsn: PUBLIC_SENTRY_DSN,
		environment: PUBLIC_VERCEL_ENV || PUBLIC_NODE_ENV || "development",
		tracesSampleRate: 0.1,
	});
}

export const handleError: HandleClientError | undefined = PUBLIC_SENTRY_DSN
	? Sentry.handleErrorWithSentry()
	: undefined;
