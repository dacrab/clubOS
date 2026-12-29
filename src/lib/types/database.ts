import type { bookings } from "#lib/db/schema/bookings.js";
import type { products } from "#lib/db/schema/products.js";

export const MEMBER_ROLES = ["owner", "admin", "manager", "staff"] as const;
export type MemberRole = (typeof MEMBER_ROLES)[number];

export const BOOKING_TYPES = ["birthday", "football", "event", "other"] as const;
export type BookingType = (typeof BOOKING_TYPES)[number];

export const BOOKING_STATUSES = [
	"pending",
	"confirmed",
	"canceled",
	"completed",
	"no_show",
] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];

export const SUBSCRIPTION_STATUSES = [
	"trialing",
	"active",
	"canceled",
	"past_due",
	"unpaid",
	"paused",
] as const;
export type SubscriptionStatus = (typeof SUBSCRIPTION_STATUSES)[number];

export const DB_ACTIONS = [
	"products.insert",
	"products.update",
	"products.delete",
	"products.search",
	"categories.insert",
	"categories.update",
	"categories.delete",
	"bookings.insert",
	"bookings.update",
	"bookings.delete",
	"bookings.checkConflict",
	"registerSessions.insert",
	"registerSessions.close",
	"orders.create",
] as const;
export type DbAction = (typeof DB_ACTIONS)[number];

export const TRIAL_DAYS = 14;
export const DEFAULT_TIMEZONE = "Europe/Athens";
export const DAY_MS = 86_400_000;

export type Product = typeof products.$inferSelect;
export type ProductSale = Pick<
	Product,
	"id" | "categoryId" | "name" | "price" | "stockQuantity" | "trackInventory"
>;
export type Booking = typeof bookings.$inferSelect;

/** Persisted JSONB shape — keys are storage format, do not rename. */
export interface BookingDetails {
	field_number?: string;
	num_players?: number;
	num_children?: number;
	num_adults?: number;
	package_type?: string;
}

type ProductRef = { id: string; name: string } | null;

export interface OrderItemView {
	id: string;
	quantity: number;
	unitPrice: number;
	lineTotal: number;
	isTreat: boolean;
	isDeleted: boolean;
	productRef: ProductRef;
}

export interface OrderView {
	id: string;
	sessionId?: string | null;
	createdAt: string;
	subtotal: number;
	discountAmount: number;
	totalAmount: number;
	couponCount: number;
	orderItems: OrderItemView[];
}

export interface CategoryPartial {
	id: string;
	name: string;
	parentId: string | null;
	description: string | null;
}

export interface ProductForm {
	name: string;
	description: string;
	price: number;
	stockQuantity: number;
	categoryId: string;
	imageUrl: string;
}

export interface UserView {
	id: string;
	email: string;
	fullName: string | null;
	role: MemberRole;
}

export interface UserForm {
	fullName: string;
	email: string;
	password: string;
	role: MemberRole;
}

export interface CartItem {
	product: ProductSale;
	quantity: number;
	isTreat: boolean;
}

export interface SessionUser {
	id: string;
	fullName: string | null;
	role: MemberRole;
	tenantId: string | null;
	facilityId: string | null;
}
