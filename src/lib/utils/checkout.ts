import { apiRequest } from "./api";
import { isRecord } from "./helpers";

export async function startCheckout(planId: string): Promise<string> {
	const body = await apiRequest("/api/billing/checkout", "POST", { planId });
	const record = isRecord(body) ? body : null;
	const url = record && typeof record["url"] === "string" ? record["url"] : undefined;
	if (!url) throw new Error("Checkout response missing URL");
	return url;
}
