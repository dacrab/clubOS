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

/**
 * Convert a UUID text prefix (hex digits, optional dashes) into an inclusive
 * [lower, upper] UUID range for indexed lookups. Returns null if the input
 * cannot match any UUID.
 */
export function uuidPrefixRange(search: string): { lower: string; upper: string } | null {
	const hex = search.trim().toLowerCase().replaceAll("-", "");
	if (!hex || hex.length > 32 || !/^[0-9a-f]+$/.test(hex)) return null;
	const pad = (ch: string) => hex + ch.repeat(32 - hex.length);
	const format = (h: string) =>
		`${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
	return { lower: format(pad("0")), upper: format(pad("f")) };
}

export const getActiveOrderItems = (items: OrderItemView[] | null | undefined): OrderItemView[] =>
	items?.filter((i) => !i.isDeleted) ?? [];
