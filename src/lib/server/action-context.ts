import type { DbClient } from "#lib/db/client.js";
import { UuidSchema } from "#lib/schemas.js";
import { isRecord } from "#lib/utils/helpers.js";

export interface ActionContext {
	db: DbClient;
	userId: string;
	facilityId: string;
	data: unknown;
	filter: unknown;
}

export const invalidRequest = (): Response =>
	Response.json({ error: "Invalid request" }, { status: 400 });

export const forbidden = (msg = "Forbidden"): Response =>
	Response.json({ error: msg }, { status: 403 });

/** A filter id must be a uuid: the column is uuid-typed, so a non-uuid string
 * would surface as a Postgres cast error instead of an invalid request. */
export function filterId(filter: unknown): string | null {
	const raw = isRecord(filter) ? filter["id"] : undefined;
	const parsed = UuidSchema.safeParse(raw);
	return parsed.success ? parsed.data : null;
}
