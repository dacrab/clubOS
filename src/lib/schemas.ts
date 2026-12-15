import { z } from "zod";
import {
	CURRENCY_CODES,
	DATE_FORMATS,
	type TenantSettings,
	TIME_FORMATS,
} from "#lib/config/settings.js";
import {
	BOOKING_STATUSES,
	BOOKING_TYPES,
	type BookingDetails,
	DB_ACTIONS,
	MEMBER_ROLES,
} from "#lib/types/database.js";

const MemberRoleSchema = z.enum(MEMBER_ROLES);

export const BookingTypeSchema = z.enum(BOOKING_TYPES);

const BookingStatusSchema = z.enum(BOOKING_STATUSES);

const IsoDateSchema = z
	.string()
	.refine((s) => !Number.isNaN(Date.parse(s)), { message: "Invalid date string" });

export const BookingIdSchema = z.string().uuid();

const PlanIdSchema = z.enum(["basic", "pro", "enterprise"]);

const DbActionSchema = z.enum(DB_ACTIONS);

export const DbRequestSchema = z.object({
	action: DbActionSchema,
	data: z.record(z.string(), z.unknown()).optional(),
	filter: z.record(z.string(), z.unknown()).optional(),
});

export const BookingConflictFilterSchema = z.object({
	type: BookingTypeSchema.optional(),
	startsAt: IsoDateSchema,
	endsAt: IsoDateSchema,
	excludeId: z.string().uuid().optional(),
});

export const RegisterSessionCloseFilterSchema = z.object({
	sessionId: z.string().uuid(),
	closingCash: z.number().optional(),
	notes: z.string().nullable().optional(),
});

export const OrderCreateFilterSchema = z.object({
	sessionId: z.string().uuid(),
	items: z
		.array(
			z.object({
				productId: z.string().min(1),
				quantity: z.number().int().positive(),
				isTreat: z.boolean().optional(),
			}),
		)
		.min(1),
	couponCount: z.number().int().min(0).optional(),
});

const ProductFormSchema = z
	.object({
		name: z.string().min(1),
		description: z.string().nullable().optional(),
		price: z.number().min(0),
		stockQuantity: z.number().int().min(0).optional(),
		categoryId: z.string().nullable().optional(),
		imageUrl: z.string().nullable().optional(),
	})
	.transform((v) => ({
		name: v.name,
		description: v.description ?? null,
		price: v.price,
		stockQuantity: v.stockQuantity ?? 0,
		categoryId: v.categoryId ?? null,
		imageUrl: v.imageUrl ?? null,
	}));

const CategoryFormSchema = z
	.object({
		name: z.string().min(1),
		description: z.string().nullable().optional(),
		parentId: z.string().nullable().optional(),
	})
	.transform((v) => ({
		name: v.name,
		description: v.description ?? null,
		parentId: v.parentId ?? null,
	}));

const BookingDetailsSchema = z.object({
	field_number: z.exactOptional(z.string()),
	num_players: z.exactOptional(z.number()),
	num_children: z.exactOptional(z.number()),
	num_adults: z.exactOptional(z.number()),
	package_type: z.exactOptional(z.string()),
});

/** Validate persisted booking JSONB details at read/write boundaries. */
export function parseBookingDetails(value: unknown): BookingDetails {
	return BookingDetailsSchema.parse(value ?? {});
}

const BookingFormSchema = z
	.object({
		type: BookingTypeSchema,
		customerName: z.string().min(1),
		customerPhone: z.string().nullable().optional(),
		customerEmail: z.string().nullable().optional(),
		startsAt: IsoDateSchema,
		endsAt: IsoDateSchema,
		status: BookingStatusSchema.optional(),
		notes: z.string().nullable().optional(),
		details: BookingDetailsSchema.optional(),
	})
	.refine((v) => Date.parse(v.endsAt) > Date.parse(v.startsAt), {
		message: "End time must be after start time",
		path: ["endsAt"],
	})
	.transform((v) => ({
		type: v.type,
		customerName: v.customerName,
		customerPhone: v.customerPhone || null,
		customerEmail: v.customerEmail || null,
		startsAt: new Date(v.startsAt),
		endsAt: new Date(v.endsAt),
		status: v.status,
		notes: v.notes || null,
		details: v.details ?? {},
	}));

const RegisterSessionOpenSchema = z
	.object({
		openingCash: z.number().min(0).optional(),
		openedAt: IsoDateSchema.optional(),
	})
	.transform((v) => ({
		openingCash: v.openingCash ?? 0,
		...(v.openedAt ? { openedAt: new Date(v.openedAt) } : {}),
	}));

export { BookingFormSchema, CategoryFormSchema, ProductFormSchema, RegisterSessionOpenSchema };

export const CheckoutBodySchema = z.object({
	planId: PlanIdSchema,
});

export const BookingConfirmBodySchema = z.object({
	id: BookingIdSchema,
});

export const OnboardingBodySchema = z.object({
	tenant: z.object({
		name: z.string().min(1, "Tenant name is required"),
		slug: z.string().nullable().optional(),
	}),
	facility: z.object({
		name: z.string().min(1, "Facility name is required"),
		address: z.string().nullable().optional(),
		phone: z.string().nullable().optional(),
		email: z.string().email().nullable().optional().or(z.literal("")),
		timezone: z.string().nullable().optional(),
	}),
	createTrial: z.boolean().optional(),
});

export const TenantSettingsSchema = z
	.object({
		currency_code: z.exactOptional(z.enum(CURRENCY_CODES)),
		date_format: z.exactOptional(z.enum(DATE_FORMATS)),
		time_format: z.exactOptional(z.enum(TIME_FORMATS)),
		low_stock_threshold: z.exactOptional(z.number()),
		coupons_value: z.exactOptional(z.number()),
		football_fields_count: z.exactOptional(z.number()),
		appointment_buffer_min: z.exactOptional(z.number()),
		prevent_overlaps: z.exactOptional(z.boolean()),
		birthday_duration_min: z.exactOptional(z.number()),
		football_duration_min: z.exactOptional(z.number()),
	})
	.passthrough();

/** Validate persisted tenant JSONB settings at read/write boundaries. */
export function parseTenantSettings(value: unknown): Partial<TenantSettings> {
	return TenantSettingsSchema.parse(value);
}

export const AdminUserCreateSchema = z.object({
	email: z.string().email(),
	fullName: z.string().min(1),
	password: z.string().min(6),
	role: MemberRoleSchema,
});

export const AdminUserUpdateSchema = z.object({
	id: z.string().min(1),
	fullName: z.string().optional(),
	role: MemberRoleSchema.optional(),
	password: z.string().optional(),
});

export const AdminUserDeleteSchema = z.object({
	id: z.string().min(1),
});

/** Product row as serialized by /api/db (dates arrive as ISO strings). */
const ProductResponseSchema = z.object({
	id: z.string(),
	facilityId: z.string(),
	categoryId: z.string().nullable(),
	name: z.string(),
	description: z.string().nullable(),
	price: z.number(),
	stockQuantity: z.number().int(),
	trackInventory: z.boolean(),
	imageUrl: z.string().nullable(),
	searchVector: z.string().nullable(),
	createdAt: z.coerce.date(),
	updatedAt: z.coerce.date(),
	createdBy: z.string().nullable(),
});

export const ProductSearchResponseSchema = z.array(ProductResponseSchema);

export const BookingConflictResponseSchema = z.object({
	conflict: z.boolean(),
});

export const BookingInsertResponseSchema = z.object({
	id: z.string().uuid(),
});

export const OrderCreateResponseSchema = z.object({
	id: z.string().uuid(),
});
