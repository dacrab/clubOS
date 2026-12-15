import type { MemberRole, SubscriptionStatus } from "#lib/types/database.js";

export interface MockUser {
	id: string;
	email: string;
	role?: MemberRole;
}
export interface MockTenant {
	id: string;
	name: string;
	slug: string;
}
export interface MockMembership {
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

interface ClerkMockConfig {
	user?: MockUser | null | undefined;
	memberships?: MockMembership[];
	subscriptions?: {
		tenantId: string;
		status: SubscriptionStatus;
		trialEnd?: Date | undefined;
		currentPeriodEnd?: Date | undefined;
	}[];
	tenants?: MockTenant[];
}

export const createMockLocals = (config: ClerkMockConfig = {}): Record<string, unknown> => {
	const { user, memberships = [], subscriptions = [], tenants = [] } = config;
	const primary = memberships[0];
	const tenant = primary ? (tenants.find((t) => t.id === primary.tenantId) ?? null) : null;
	const subscription = primary
		? (subscriptions.find((s) => s.tenantId === primary.tenantId) ?? null)
		: null;
	const ctx =
		user && primary
			? {
					membership: {
						userId: primary.userId,
						role: primary.role,
						tenantId: primary.tenantId,
						facilityId: primary.facilityId,
						isPrimary: primary.isPrimary,
					},
					subscription: subscription
						? {
								status: subscription.status,
								trialEnd: subscription.trialEnd?.toISOString() ?? null,
								currentPeriodEnd: subscription.currentPeriodEnd?.toISOString() ?? null,
							}
						: null,
					tenant: tenant ? { id: tenant.id, name: tenant.name, settings: {} } : null,
					profile: { fullName: "Test User" },
					activeSession: null,
				}
			: null;
	return { userId: user?.id ?? null, userCtx: ctx };
};
