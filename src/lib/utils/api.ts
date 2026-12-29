import type { z } from "zod";
import type { DbAction } from "#lib/types/database.js";
import { isRecord } from "./helpers";

interface ApiOptions {
	data?: Record<string, unknown>;
	filter?: Record<string, unknown>;
	signal?: AbortSignal;
}

/**
 * All /api/db success responses are raw JSON payloads (rows, `row | null`,
 * `{ success: true }`); failures respond `{ error }` with a non-2xx status.
 * Parse 2xx bodies strictly so shape drift fails loudly at this boundary
 * instead of surfacing as `undefined` deep inside a component. A 2xx body
 * carrying an error envelope is drift too — throw rather than return it.
 */
async function parseOkBody(res: Response): Promise<unknown> {
	const body = await res.text();
	if (body === "") return null;
	try {
		const parsed: unknown = JSON.parse(body);
		return parsed;
	} catch {
		throw new Error("Malformed API response");
	}
}

async function request(url: string, init: RequestInit): Promise<unknown> {
	const res = await fetch(url, init);
	if (!res.ok) throw new Error(await errorMessage(res));
	const payload = await parseOkBody(res);
	const record = isRecord(payload) ? payload : null;
	if (record && "error" in record) {
		throw new Error(
			typeof record["error"] === "string" ? record["error"] : "Malformed API response",
		);
	}
	return payload;
}

async function callDbAction(action: DbAction, opts?: ApiOptions): Promise<unknown> {
	return request("/api/db", {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: JSON.stringify({ action, data: opts?.data, filter: opts?.filter }),
		...(opts?.signal ? { signal: opts.signal } : {}),
	});
}

/** Call a /api/db action and validate its response against the expected schema. */
export async function api<T>(
	action: DbAction,
	schema: z.ZodType<T>,
	opts?: ApiOptions,
): Promise<T> {
	const parsed = schema.safeParse(await callDbAction(action, opts));
	if (!parsed.success) throw new Error("Malformed API response");
	return parsed.data;
}

/** Call a /api/db action whose success payload is not read by the caller. */
export async function apiVoid(action: DbAction, opts?: ApiOptions): Promise<void> {
	await callDbAction(action, opts);
}

/** Fetch an API endpoint with the given method (JSON body if provided). */
export async function apiRequest(
	url: string,
	method: string,
	body?: unknown,
	opts?: { signal?: AbortSignal },
): Promise<unknown> {
	return request(url, {
		method,
		headers: { "content-type": "application/json" },
		...(body ? { body: JSON.stringify(body) } : {}),
		...(opts?.signal ? { signal: opts.signal } : {}),
	});
}

/** Prefer a JSON `{ error }` payload; fall back to plain text (e.g. users API). */
async function errorMessage(res: Response): Promise<string> {
	const text = await res.text().catch(() => "");
	if (!text) return "API error";
	try {
		const parsed: unknown = JSON.parse(text);
		const record = isRecord(parsed) ? parsed : null;
		const error = record && typeof record["error"] === "string" ? record["error"] : undefined;
		return error ?? "API error";
	} catch {
		return text;
	}
}
