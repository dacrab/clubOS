import type { BookingStatus, MemberRole, OrderItemView } from "#lib/types/database.js";

type BadgeVariant = "default" | "secondary" | "destructive" | "outline" | "success" | "warning";

const ROLE_BADGE: Record<MemberRole, BadgeVariant> = {
	owner: "destructive",
	admin: "default",
	manager: "secondary",
	staff: "outline",
};

const STATUS_BADGE: Record<BookingStatus, BadgeVariant> = {
	confirmed: "success",
	canceled: "destructive",
	no_show: "warning",
	pending: "secondary",
	completed: "secondary",
};

export const getRoleBadgeVariant = (role: MemberRole | undefined): BadgeVariant =>
	role ? ROLE_BADGE[role] : "outline";

export const getBookingStatusBadgeVariant = (status: BookingStatus | undefined): BadgeVariant =>
	status ? STATUS_BADGE[status] : "secondary";

export const shortId = (id: string): string => id.slice(0, 8);

/** Runtime guard for a plain JSON object; excludes null, arrays and primitives. */
export function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Escape SQL LIKE wildcards so user input matches literally. */
export const escapeLike = (s: string): string => s.replace(/[\\%_]/g, "\\$&");

export const getActiveOrderItems = (items: OrderItemView[] | null | undefined): OrderItemView[] =>
	items?.filter((i) => !i.isDeleted) ?? [];
