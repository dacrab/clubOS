import type { MemberRole } from "#lib/types/database.js";

export interface MockUser {
	id: string;
	email: string;
	role?: MemberRole;
}
interface MockTenant {
	id: string;
	name: string;
	slug: string;
}
interface MockMembership {
	userId: string;
	tenantId: string;
	facilityId: string | null;
	role: MemberRole;
	isPrimary: boolean;
}

export const generateId = (): string => `test-${Date.now()}-${Math.random().toString(36).slice(2)}`;

export const createMockUser = (o: Partial<MockUser> = {}): MockUser => ({
	id: generateId(),
	email: `test-${Date.now()}@example.com`,
	role: "staff",
	...o,
});

export const createMockTenant = (o: Partial<MockTenant> = {}): MockTenant => ({
	id: generateId(),
	name: `Tenant ${Date.now()}`,
	slug: `tenant-${Date.now()}`,
	...o,
});

export const createMockMembership = (
	userId: string,
	tenantId: string,
	o: Partial<Omit<MockMembership, "userId" | "tenantId">> = {},
): MockMembership => ({
	userId,
	tenantId,
	facilityId: null,
	role: "staff",
	isPrimary: false,
	...o,
});

export const createMockRequest = (
	o: { method?: string; body?: unknown; headers?: Record<string, string> } = {},
): Request => {
	const { method = "GET", body, headers = {} } = o;
	return new Request("http://localhost", {
		method,
		headers: { "Content-Type": "application/json", ...headers },
		...(body && method !== "GET" ? { body: JSON.stringify(body) } : {}),
	});
};
