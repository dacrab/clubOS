import { beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { api, apiRequest, apiVoid } from "./api";

const fetchMock = vi.fn();
vi.stubGlobal("fetch", fetchMock);

const jsonResponse = (body: unknown, status = 200): Response =>
	new Response(JSON.stringify(body), { status });

beforeEach(() => {
	fetchMock.mockReset();
});

describe("api", () => {
	const Schema = z.object({ id: z.string() });

	it("parses and validates a success response", async () => {
		fetchMock.mockResolvedValueOnce(jsonResponse({ id: "abc", extra: true }));
		await expect(api("orders.create", Schema)).resolves.toEqual({ id: "abc" });
	});

	it("rejects a response that drifts from the schema", async () => {
		fetchMock.mockResolvedValueOnce(jsonResponse({ id: 123 }));
		await expect(api("orders.create", Schema)).rejects.toThrow("Malformed API response");
	});

	it("rejects malformed JSON", async () => {
		fetchMock.mockResolvedValueOnce(new Response("not json", { status: 200 }));
		await expect(api("orders.create", Schema)).rejects.toThrow("Malformed API response");
	});

	it("surfaces JSON error envelopes on non-2xx responses", async () => {
		fetchMock.mockResolvedValueOnce(jsonResponse({ error: "Nope" }, 409));
		await expect(api("bookings.insert", Schema)).rejects.toThrow("Nope");
	});

	it("rejects an error envelope returned with a 2xx status", async () => {
		fetchMock.mockResolvedValueOnce(jsonResponse({ error: "Drift" }));
		await expect(api("bookings.insert", Schema)).rejects.toThrow("Drift");
	});
});

describe("apiVoid", () => {
	it("accepts an empty success body", async () => {
		fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));
		await expect(apiVoid("products.delete", { filter: { id: "x" } })).resolves.toBeUndefined();
	});
});

describe("apiRequest", () => {
	it("resolves for a successful empty response", async () => {
		fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));
		await expect(apiRequest("/api/admin/users", "DELETE", { id: "u2" })).resolves.toBeUndefined();
	});

	it("surfaces plain-text errors", async () => {
		fetchMock.mockResolvedValueOnce(new Response("Forbidden", { status: 403 }));
		await expect(apiRequest("/api/admin/users", "DELETE", { id: "u2" })).rejects.toThrow(
			"Forbidden",
		);
	});
});
