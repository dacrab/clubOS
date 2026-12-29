import { isRecord } from "#lib/utils/helpers.js";

/** Parse a JSON body, falling back to an empty object on malformed or non-object input. */
export async function parseJsonBody(request: Request): Promise<Record<string, unknown>> {
	const body = await request.json().catch(() => ({}));
	return isRecord(body) ? body : {};
}
