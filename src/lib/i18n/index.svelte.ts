import { isRecord } from "#lib/utils/helpers.js";
import { browser } from "$app/env";
import el from "./el.json";
import en from "./en.json";

export type Locale = "en" | "el";

const translations = { en, el } as const;

const getNestedValue = (obj: Record<string, unknown>, path: string): string => {
	const result = path
		.split(".")
		.reduce<unknown>((acc, key) => (isRecord(acc) && key in acc ? acc[key] : undefined), obj);
	return typeof result === "string" ? result : path;
};

let locale = $state<Locale>("en");

if (browser) {
	const saved = localStorage.getItem("locale");
	const initial: Locale = saved === "el" ? "el" : "en";
	locale = initial;
	document.documentElement.setAttribute("lang", initial);
}

export const i18n = {
	get locale() {
		return locale;
	},
	setLocale(l: Locale) {
		locale = l;
		if (browser) {
			localStorage.setItem("locale", l);
			document.documentElement.setAttribute("lang", l);
		}
	},
	t(key: string, params?: Record<string, string | number>) {
		const value = getNestedValue(translations[locale], key);
		if (!params) return value;
		return value.replace(/\{(\w+)\}/g, (match, name: string) =>
			name in params ? String(params[name]) : match,
		);
	},
};

export const { t } = i18n;
