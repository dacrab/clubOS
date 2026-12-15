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
import type { RequestHandler } from "./$types";

export const POST: RequestHandler = async ({ request, locals }) => {
	const ctx = await requireAdmin(locals.userId);
	if (ctx instanceof Response) return ctx;

	const parsed = AdminUserCreateSchema.safeParse(await request.json().catch(() => ({})));
	if (!parsed.success) return new Response("Missing required fields", { status: 400 });

	const { email, fullName, password, role } = parsed.data;
	if (!canAssign(ctx.callerRole, role))
		return new Response("Cannot assign higher privileges", { status: 403 });

	const clerkUser = await clerkClient.users.createUser({
		emailAddress: [email],
		password,
		publicMetadata: { role },
	});

	const db = getDb();
	await db.insert(users).values({ id: clerkUser.id, fullName }).onConflictDoNothing();
	await db.insert(memberships).values({
		userId: clerkUser.id,
		tenantId: ctx.tenantId,
		role,
		isPrimary: true,
	});

	return Response.json({ id: clerkUser.id });
};

async function inTenant(userId: string, tenantId: string): Promise<boolean> {
	const rows = await getDb()
		.select({ tenantId: memberships.tenantId })
		.from(memberships)
		.where(and(eq(memberships.userId, userId), eq(memberships.tenantId, tenantId)))
		.limit(1);
	return rows.length > 0;
}

async function updateUser(
	id: string,
	ctx: AdminCtx,
	data: z.infer<typeof AdminUserUpdateSchema>,
): Promise<Response> {
	if (!(await inTenant(id, ctx.tenantId)))
		return new Response("User not found in your tenant", { status: 404 });

	const db = getDb();
	const { fullName, role, password } = data;
	if (role && !canAssign(ctx.callerRole, role))
		return new Response("Cannot assign higher privileges", { status: 403 });

	if (password) await clerkClient.users.updateUser(id, { password });

	if (fullName) await db.update(users).set({ fullName }).where(eq(users.id, id));
	if (role)
		await db
			.update(memberships)
			.set({ role })
			.where(and(eq(memberships.userId, id), eq(memberships.tenantId, ctx.tenantId)));

	return new Response(null, { status: 204 });
}

export const PATCH: RequestHandler = async ({ request, locals }) => {
	const ctx = await requireAdmin(locals.userId);
	if (ctx instanceof Response) return ctx;

	const parsed = AdminUserUpdateSchema.safeParse(await request.json().catch(() => ({})));
	if (!parsed.success) return new Response("Missing required fields", { status: 400 });

	return updateUser(parsed.data.id, ctx, parsed.data);
};

export const DELETE: RequestHandler = async ({ request, locals }) => {
	const ctx = await requireAdmin(locals.userId);
	if (ctx instanceof Response) return ctx;

	const parsed = AdminUserDeleteSchema.safeParse(await request.json().catch(() => ({})));
	if (!parsed.success) return new Response("Missing id", { status: 400 });

	if (!(await inTenant(parsed.data.id, ctx.tenantId)))
		return new Response("User not found in your tenant", { status: 404 });

	await clerkClient.users.deleteUser(parsed.data.id);
	return new Response(null, { status: 204 });
};
