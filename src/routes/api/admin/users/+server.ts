import { and, eq } from "drizzle-orm";
import { clerkClient } from "svelte-clerk/server";
import type { z } from "zod";
import { getDb } from "#lib/db/client.js";
import { memberships } from "#lib/db/schema/memberships.js";
import { users } from "#lib/db/schema/users.js";
import {
	AdminUserCreateSchema,
	AdminUserDeleteSchema,
	AdminUserUpdateSchema,
} from "#lib/schemas.js";
import { type AdminCtx, canAssign, requireAdmin } from "#lib/server/admin-helpers.js";
import { parseJsonBody } from "#lib/server/http.js";
import type { MemberRole } from "#lib/types/database.js";
import type { RequestHandler } from "./$types";

export const POST: RequestHandler = async ({ request, locals }) => {
	const ctx = await requireAdmin(locals.userId);
	if (ctx instanceof Response) return ctx;

	const parsed = AdminUserCreateSchema.safeParse(await parseJsonBody(request));
	if (!parsed.success) return new Response("Missing required fields", { status: 400 });

	const { email, fullName, password, role } = parsed.data;
	if (!canAssign(ctx.callerRole, role))
		return new Response("Cannot assign higher privileges", { status: 403 });

	const clerkUser = await clerkClient.users.createUser({
		emailAddress: [email],
		password,
		publicMetadata: { role },
	});

	try {
		const db = getDb();
		await db.transaction(async (tx) => {
			await tx.insert(users).values({ id: clerkUser.id, fullName }).onConflictDoNothing();
			await tx.insert(memberships).values({
				userId: clerkUser.id,
				tenantId: ctx.tenantId,
				role,
				isPrimary: true,
			});
		});
	} catch (err) {
		await clerkClient.users.deleteUser(clerkUser.id).catch(() => {});
		throw err;
	}

	return Response.json({ id: clerkUser.id });
};

async function targetRole(userId: string, tenantId: string): Promise<MemberRole | null> {
	const rows = await getDb()
		.select({ role: memberships.role })
		.from(memberships)
		.where(and(eq(memberships.userId, userId), eq(memberships.tenantId, tenantId)))
		.limit(1);
	return rows[0]?.role ?? null;
}

async function updateUser(
	id: string,
	ctx: AdminCtx,
	data: z.infer<typeof AdminUserUpdateSchema>,
): Promise<Response> {
	const current = await targetRole(id, ctx.tenantId);
	if (!current) return new Response("User not found in your tenant", { status: 404 });

	const db = getDb();
	const { fullName, role, password } = data;
	if (current === "owner" && ctx.callerRole !== "owner")
		return new Response("Cannot modify an owner", { status: 403 });
	if (role && role !== current && id === ctx.callerId)
		return new Response("Cannot change your own role", { status: 400 });
	if (role && !canAssign(ctx.callerRole, role))
		return new Response("Cannot assign higher privileges", { status: 403 });

	if (password) await clerkClient.users.updateUser(id, { password });

	await db.transaction(async (tx) => {
		if (fullName) await tx.update(users).set({ fullName }).where(eq(users.id, id));
		if (role)
			await tx
				.update(memberships)
				.set({ role })
				.where(and(eq(memberships.userId, id), eq(memberships.tenantId, ctx.tenantId)));
	});

	return new Response(null, { status: 204 });
}

export const PATCH: RequestHandler = async ({ request, locals }) => {
	const ctx = await requireAdmin(locals.userId);
	if (ctx instanceof Response) return ctx;

	const parsed = AdminUserUpdateSchema.safeParse(await parseJsonBody(request));
	if (!parsed.success) return new Response("Missing required fields", { status: 400 });

	return updateUser(parsed.data.id, ctx, parsed.data);
};

export const DELETE: RequestHandler = async ({ request, locals }) => {
	const ctx = await requireAdmin(locals.userId);
	if (ctx instanceof Response) return ctx;

	const parsed = AdminUserDeleteSchema.safeParse(await parseJsonBody(request));
	if (!parsed.success) return new Response("Missing id", { status: 400 });

	const id = parsed.data.id;
	const current = await targetRole(id, ctx.tenantId);
	if (!current) return new Response("User not found in your tenant", { status: 404 });
	if (current === "owner" && ctx.callerRole !== "owner")
		return new Response("Cannot delete an owner", { status: 403 });
	if (id === ctx.callerId) return new Response("Cannot delete yourself", { status: 400 });

	const db = getDb();
	const removedGlobally = await db.transaction(async (tx) => {
		await tx
			.delete(memberships)
			.where(and(eq(memberships.userId, id), eq(memberships.tenantId, ctx.tenantId)));
		const remaining = await tx
			.select({ id: memberships.id })
			.from(memberships)
			.where(eq(memberships.userId, id))
			.limit(1);
		if (remaining.length) return false;
		await tx.delete(users).where(eq(users.id, id));
		return true;
	});

	if (removedGlobally) await clerkClient.users.deleteUser(id);
	return new Response(null, { status: 204 });
};
