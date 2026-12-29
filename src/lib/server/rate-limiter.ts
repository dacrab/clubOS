/**
 * Rate limiting with a pluggable store. Uses Upstash Redis (REST, fetch-based)
 * when UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN are set so the limit
 * holds across serverless instances; otherwise falls back to a process-local
 * Map that only softens abuse within one warm instance. Any Upstash failure
 * fails open to the memory store (logged once per process).
 */
import { isRecord } from "#lib/utils/helpers.js";
import { UPSTASH_REDIS_REST_TOKEN, UPSTASH_REDIS_REST_URL } from "$app/env/private";

interface Hit {
	count: number;
	resetAt: number;
}

const memStore = new Map<string, Hit>();
let lastCleanup = Date.now();

function cleanupMemory(now: number) {
	if (now - lastCleanup < 60_000) return;
	lastCleanup = now;
	for (const [key, entry] of memStore) {
		if (now > entry.resetAt) memStore.delete(key);
	}
}

async function hitMemory(key: string, windowMs: number): Promise<Hit> {
	const now = Date.now();
	cleanupMemory(now);
	const entry = memStore.get(key);
	if (!entry || now > entry.resetAt) {
		const fresh = { count: 1, resetAt: now + windowMs };
		memStore.set(key, fresh);
		return fresh;
	}
	entry.count += 1;
	return entry;
}

let upstashWarned = false;

function warnOnce(message: string, err: unknown) {
	if (upstashWarned) return;
	upstashWarned = true;
	const detail = err instanceof Error ? err.message : String(err);
	process.emitWarning(`rate-limiter: ${message}, failing open to memory (${detail})`);
}

async function hitUpstash(key: string, windowMs: number): Promise<Hit> {
	const now = Date.now();
	const res = await fetch(`${UPSTASH_REDIS_REST_URL}/pipeline`, {
		method: "POST",
		headers: {
			authorization: `Bearer ${UPSTASH_REDIS_REST_TOKEN}`,
			"content-type": "application/json",
		},
		body: JSON.stringify([
			["INCR", key],
			["EXPIRE", key, String(Math.ceil(windowMs / 1000)), "NX"],
			["PTTL", key],
		]),
	});
	if (!res.ok) throw new Error(`Upstash REST ${res.status}`);
	const body: unknown = await res.json();
	if (!Array.isArray(body)) throw new Error("Upstash REST: unexpected body");
	const results = body.map((r) => (isRecord(r) ? r["result"] : undefined));
	const count = Number(results[0] ?? 0);
	const pttl = Number(results[2] ?? -1);
	return { count, resetAt: pttl > 0 ? now + pttl : now + windowMs };
}

async function hit(key: string, windowMs: number): Promise<Hit> {
	if (UPSTASH_REDIS_REST_URL && UPSTASH_REDIS_REST_TOKEN) {
		try {
			return await hitUpstash(key, windowMs);
		} catch (err) {
			warnOnce("Upstash unavailable", err);
		}
	}
	return hitMemory(key, windowMs);
}

const TIERS = {
	burst: { limit: 30, windowMs: 10_000 },
	minute: { limit: 200, windowMs: 60_000 },
} as const;

export async function checkRateLimit(
	key: string,
	tier: "burst" | "minute" = "burst",
): Promise<{ allowed: boolean; remaining: number; resetAt: number }> {
	const { limit, windowMs } = TIERS[tier];
	const { count, resetAt } = await hit(`${tier}:${key}`, windowMs);
	return {
		allowed: count <= limit,
		remaining: Math.max(0, limit - count),
		resetAt,
	};
}

/** Test hook: clear the in-process memory store. */
export function __resetMemoryStore(): void {
	memStore.clear();
	lastCleanup = Date.now();
}
