import type { MemberRole } from "#lib/types/database.js";

const ROLE_HOME: Record<MemberRole, string> = {
	owner: "/admin",
	admin: "/admin",
	manager: "/secretary",
	staff: "/staff",
};

const ROLE_RANK: Record<MemberRole, number> = {
	staff: 0,
	manager: 1,
	admin: 2,
	owner: 3,
};

export const getHomeForRole = (role: MemberRole | null): string =>
	role && role in ROLE_HOME ? ROLE_HOME[role] : "/";

/** True when the role meets or exceeds `min` in the owner > admin > manager > staff hierarchy. */
export const hasRole = (role: MemberRole | null | undefined, min: MemberRole): boolean =>
	role !== null && role !== undefined && ROLE_RANK[role] >= ROLE_RANK[min];

export const isAdminRole = (role: MemberRole | null | undefined): boolean => hasRole(role, "admin");
