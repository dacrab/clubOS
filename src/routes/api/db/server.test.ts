import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockResolveUserContext, mockGetDb } = vi.hoisted(() => ({
	mockResolveUserContext: vi.fn(),
	mockGetDb: vi.fn(),
}));

vi.mock("#lib/server/auth.js", () => ({
	resolveUserContext: mockResolveUserContext,
	EMPTY_CTX: {
		membership: null,
		profile: null,
		tenant: null,
		subscription: null,
		activeSession: null,
	},
}));
vi.mock("#lib/db/client.js", () => ({ getDb: mockGetDb }));

import type { MemberRole } from "#lib/types/database.js";
import { POST } from "./+server";

const userCtx = (
	membership: { role: MemberRole; facilityId: string | null } | null,
): App.UserContext => ({
	membership: membership ? { ...membership, tenantId: "t1" } : null,
	profile: null,
	tenant: { settings: {} },
	subscription: null,
	activeSession: null,
});

const request = (body: unknown, userId: string | null = "u1"): Parameters<typeof POST>[0] =>
	({
		request: new Request("http://localhost/api/db", {
			method: "POST",
			body: typeof body === "string" ? body : JSON.stringify(body),
		}),
		locals: { userId },
	}) as Parameters<typeof POST>[0];

beforeEach(() => {
	vi.clearAllMocks();
	mockResolveUserContext.mockResolvedValue(userCtx({ role: "owner", facilityId: "f1" }));
	mockGetDb.mockReturnValue({});
});

describe("POST /api/db", () => {
	it("returns 401 when not authenticated", async () => {
		const res = await POST(request({ action: "products.search" }, null));
		expect(res.status).toBe(401);
		expect(mockResolveUserContext).not.toHaveBeenCalled();
	});

	it("returns 403 when the user has no membership", async () => {
		mockResolveUserContext.mockResolvedValueOnce(userCtx(null));
		const res = await POST(request({ action: "products.search" }));
		expect(res.status).toBe(403);
		expect(await res.json()).toEqual({ error: "No membership" });
	});

	it("returns 400 for malformed request bodies", async () => {
		expect((await POST(request("not json"))).status).toBe(400);
		expect((await POST(request({ action: "unknown.action" }))).status).toBe(400);
	});

	it("rejects actions above the caller's role before touching the db", async () => {
		mockResolveUserContext.mockResolvedValueOnce(userCtx({ role: "staff", facilityId: "f1" }));
		const res = await POST(request({ action: "products.insert", data: { name: "X", price: 1 } }));
		expect(res.status).toBe(403);
		expect(await res.json()).toEqual({ error: "Insufficient role" });
		expect(mockGetDb).not.toHaveBeenCalled();
	});

	it("requires a facility for all db actions", async () => {
		mockResolveUserContext.mockResolvedValueOnce(userCtx({ role: "owner", facilityId: null }));
		const res = await POST(request({ action: "products.search" }));
		expect(res.status).toBe(403);
		expect(await res.json()).toEqual({ error: "Forbidden" });
	});

	it("rejects non-uuid filter ids before querying", async () => {
		const res = await POST(
			request({ action: "products.update", data: { name: "X", price: 1 }, filter: { id: "nope" } }),
		);
		expect(res.status).toBe(400);
		expect(await res.json()).toEqual({ error: "Invalid request" });
	});

	it("returns 400 when an order has no valid items", async () => {
		mockResolveUserContext.mockResolvedValueOnce(userCtx({ role: "staff", facilityId: "f1" }));
		const res = await POST(request({ action: "orders.create", filter: { items: [] } }));
		expect(res.status).toBe(400);
		expect(await res.json()).toEqual({ error: "No items" });
	});

	it("executes allowed actions scoped to the caller's facility", async () => {
		const rows = [{ id: "p1", name: "Coffee" }];
		const limit = vi.fn().mockResolvedValue(rows);
		const orderBy = vi.fn().mockReturnValue({ limit });
		const where = vi.fn().mockReturnValue({ orderBy });
		const from = vi.fn().mockReturnValue({ where });
		const select = vi.fn().mockReturnValue({ from });
		mockGetDb.mockReturnValue({ select });

		const res = await POST(request({ action: "products.search", data: { searchText: "50%_" } }));
		expect(res.status).toBe(200);
		expect(await res.json()).toEqual(rows);
		expect(select).toHaveBeenCalledOnce();
		expect(where).toHaveBeenCalledOnce();
	});
	it("maps database constraint errors to clean HTTP responses", async () => {
		const returning = vi
			.fn()
			.mockRejectedValue({ code: "23P01", constraint_name: "bookings_no_overlap" });
		const values = vi.fn().mockReturnValue({ returning });
		const insert = vi.fn().mockReturnValue({ values });
		mockGetDb.mockReturnValue({ insert });

		const res = await POST(
			request({
				action: "bookings.insert",
				data: {
					type: "birthday",
					customerName: "Ada",
					startsAt: "2026-01-02T15:00:00.000Z",
					endsAt: "2026-01-02T18:00:00.000Z",
				},
			}),
		);
		expect(res.status).toBe(409);
		expect(await res.json()).toEqual({ error: "Slot conflicts with an existing booking" });
	});
});
