import { pgEnum } from "drizzle-orm/pg-core";
import {
	BOOKING_STATUSES,
	BOOKING_TYPES,
	MEMBER_ROLES,
	SUBSCRIPTION_STATUSES,
} from "#lib/types/database.js";

export const memberRoleEnum = pgEnum("member_role", [...MEMBER_ROLES]);

export const bookingTypeEnum = pgEnum("booking_type", [...BOOKING_TYPES]);

export const bookingStatusEnum = pgEnum("booking_status", [...BOOKING_STATUSES]);

export const subscriptionStatusEnum = pgEnum("subscription_status", [...SUBSCRIPTION_STATUSES]);
