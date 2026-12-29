import { DEFAULT_SETTINGS, mergeSettings, type TenantSettings } from "#lib/config/settings.js";

let current = $state(DEFAULT_SETTINGS);

export const settings = {
	get current() {
		return current;
	},
	setSettings(newSettings: Partial<TenantSettings>) {
		current = mergeSettings(newSettings);
	},
};
