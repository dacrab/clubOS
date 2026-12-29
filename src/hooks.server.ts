import { handleErrorWithSentry, sentryHandle } from "@sentry/sveltekit";
import { redirect } from "@sveltejs/kit";
import { type Handle, type HandleServerError, sequence } from "@sveltejs/kit/hooks";
import { withClerkHandler } from "svelte-clerk/server";
import { getHomeForRole, hasRole } from "#lib/config/auth.js";
import { resolveUserContext } from "#lib/server/auth.js";
import { isActive } from "#lib/server/polar.js";
import { checkRateLimit } from "#lib/server/rate-limiter.js";
import type { MemberRole } from "#lib/types/database.js";

const enableSentry = typeof process !== "undefined" && !process.env["VITEST"];

const PUBLIC_ROUTES = ["/", "/signup"];
const AUTH_ONLY_ROUTES = ["/onboarding", "/billing"];
// Customer-facing manage page; auth is enforced by its HMAC ?token= param.
const BOOKING_MANAGE_RE = /^\/booking\/[^/]+\/manage$/;

type RouteAccess = { isPublic: boolean; isAuthOnly: boolean };

function classifyRoute(path: string): RouteAccess {
	return {
		isPublic:
			PUBLIC_ROUTES.includes(path) || BOOKING_MANAGE_RE.test(path) || path.startsWith("/api/"),
		isAuthOnly: AUTH_ONLY_ROUTES.includes(path),
	};
}

function requireRole(path: string, role: MemberRole | null): void {
	if (path.startsWith("/admin") && !hasRole(role, "admin"))
		throw redirect(307, getHomeForRole(role));
	if (path.startsWith("/secretary") && !hasRole(role, "manager"))
		throw redirect(307, getHomeForRole(role));
}

const authHandle: Handle = async ({ event, resolve }) => {
	const auth = event.locals.auth();
	const userId = "userId" in auth && typeof auth.userId === "string" ? auth.userId : null;
	event.locals.userId = userId;

	const path = event.url.pathname;
	const { isPublic, isAuthOnly } = classifyRoute(path);

	const loadCtx = async (uid: string): Promise<App.UserContext> => {
		const ctx = await resolveUserContext(uid);
		event.locals.userCtx = ctx;
		return ctx;
	};

	if (path === "/" && userId) {
		const { membership } = await loadCtx(userId);
		if (membership?.role) throw redirect(307, getHomeForRole(membership.role));
	}

	if (isPublic) return resolve(event);
	if (!userId) throw redirect(307, "/");

	const ctx = await loadCtx(userId);
	const role = ctx.membership?.role ?? null;
	const tenantId = ctx.membership?.tenantId ?? null;

	if (!(tenantId || isAuthOnly)) throw redirect(307, "/onboarding");
	if (tenantId && !isAuthOnly && !isActive(ctx.subscription)) throw redirect(307, "/billing");
	if (isAuthOnly) return resolve(event);

	requireRole(path, role);

	return resolve(event);
};

const tooManyRequests = (resetAt: number): Response =>
	new Response("Too Many Requests", {
		status: 429,
		headers: { "retry-after": String(Math.ceil((resetAt - Date.now()) / 1000)) },
	});

const securityHandle: Handle = async ({ event, resolve }) => {
	// Last entry of x-forwarded-for is the client IP appended by our own proxy/CDN;
	// earlier entries are attacker-controlled.
	const ip =
		event.request.headers.get("x-forwarded-for")?.split(",").pop()?.trim() ??
		event.getClientAddress();

	if (event.request.method !== "GET" && event.request.method !== "HEAD") {
		const result = await checkRateLimit(`write:${ip}`, "burst");
		if (!result.allowed) return tooManyRequests(result.resetAt);
	}

	const result = await checkRateLimit(`read:${ip}`, "minute");
	if (!result.allowed) return tooManyRequests(result.resetAt);

	const response = await resolve(event);

	// CSP is configured in vite.config.ts (sveltekit csp, mode 'nonce').
	response.headers.set("x-content-type-options", "nosniff");
	response.headers.set("x-frame-options", "DENY");
	response.headers.set("x-xss-protection", "0");
	response.headers.set("referrer-policy", "strict-origin-when-cross-origin");
	response.headers.set("permissions-policy", "camera=(), microphone=(), geolocation=()");

	return response;
};

export const handle = enableSentry
	? sequence(sentryHandle(), withClerkHandler(), authHandle, securityHandle)
	: sequence(withClerkHandler(), authHandle, securityHandle);

export const handleError: HandleServerError | undefined = enableSentry
	? handleErrorWithSentry()
	: undefined;
