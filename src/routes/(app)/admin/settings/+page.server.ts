import { fail } from "@sveltejs/kit";
import { eq } from "drizzle-orm";
import { DEFAULT_SETTINGS, mergeSettings } from "#lib/config/settings.js";
import { getDb } from "#lib/db/client.js";
import { tenants } from "#lib/db/schema/tenants.js";
import { parseTenantSettings, TenantSettingsSchema } from "#lib/schemas.js";
import { requireAdmin } from "#lib/server/admin-helpers.js";
import type { Actions, PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ parent }) => {
	const { user, settings } = await parent();
	if (!user.tenantId) {
		return { settings: DEFAULT_SETTINGS, tenantId: null };
	}
	return { settings: mergeSettings(settings), tenantId: user.tenantId };
};

export const actions: Actions = {
	save: async ({ request, locals }) => {
		const ctx = await requireAdmin(locals.userId);
		if (ctx instanceof Response) {
			return fail(ctx.status, { error: await ctx.text() });
		}

		const formData = await request.formData();
		const settingsJson = formData.get("settings");
		if (typeof settingsJson !== "string") return fail(400, { error: "Invalid settings" });

		try {
			const parsed = JSON.parse(settingsJson);
			const validated = TenantSettingsSchema.safeParse(parsed);
			if (!validated.success) return fail(400, { error: "Invalid settings structure" });

			const db = getDb();
			const [existing] = await db
				.select({ settings: tenants.settings })
				.from(tenants)
				.where(eq(tenants.id, ctx.tenantId))
				.limit(1);

			const merged = {
				...parseTenantSettings(existing?.settings ?? {}),
				...validated.data,
			};
			await db.update(tenants).set({ settings: merged }).where(eq(tenants.id, ctx.tenantId));
			return { success: true };
		} catch {
			return fail(400, { error: "Invalid JSON" });
		}
	},
};
