import { toast } from "svelte-sonner";
import { t } from "#lib/i18n/index.svelte.js";
import { refreshAll } from "$app/navigation";

/** Run a mutation, toast success or the error message, and refresh page data. */
export async function runCrud(fn: () => unknown | Promise<unknown>): Promise<boolean> {
	try {
		await fn();
		toast.success(t("common.success"));
		await refreshAll();
		return true;
	} catch (err) {
		toast.error(err instanceof Error ? err.message : t("common.error"));
		return false;
	}
}
