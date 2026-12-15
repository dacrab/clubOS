import { isRecord } from "./helpers";

export async function startCheckout(planId: string): Promise<string> {
	const res = await fetch("/api/billing/checkout", {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({ planId }),
	});
	const body: unknown = await res.json().catch(() => {
		throw new Error(`Unexpected response: ${res.status} ${res.statusText}`);
	});
	const record = isRecord(body) ? body : null;
	const error = record && typeof record["error"] === "string" ? record["error"] : undefined;
	const url = record && typeof record["url"] === "string" ? record["url"] : undefined;
	if (!res.ok || error) throw new Error(error ?? "Checkout request failed");
	if (!url) throw new Error("Checkout response missing URL");
	return url;
}
