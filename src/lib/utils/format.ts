import { currencySymbol } from "#lib/config/settings.js";
import { settings } from "#lib/state/settings.svelte.js";

const pad = (n: number): string => String(n).padStart(2, "0");

export function tomorrowAt(hour: number): Date {
	const d = new Date();
	d.setDate(d.getDate() + 1);
	d.setHours(hour, 0, 0, 0);
	return d;
}

export function fmtDate(date: string | Date, includeTime = true): string {
	const d = typeof date === "string" ? new Date(date) : date;
	if (Number.isNaN(d.getTime())) return "-";

	const day = pad(d.getDate());
	const month = pad(d.getMonth() + 1);
	const year = String(d.getFullYear());
	const dateStr = settings.current.date_format
		.replace("YYYY", year)
		.replace("MM", month)
		.replace("DD", day);

	if (!includeTime) return dateStr;
	const h24 = d.getHours();
	const min = pad(d.getMinutes());
	const timeStr =
		settings.current.time_format === "12h"
			? `${h24 % 12 || 12}:${min} ${h24 < 12 ? "AM" : "PM"}`
			: `${pad(h24)}:${min}`;
	return `${dateStr} ${timeStr}`;
}

export function fmtCurrency(value: number): string {
	return new Intl.NumberFormat(undefined, {
		style: "currency",
		currency: settings.current.currency_code,
	}).format(value);
}

/** Format a Date as a local `YYYY-MM-DD` or `YYYY-MM-DDTHH:MM` string. */
export function formatDateTimeLocal(date: Date, withTime = true): string {
	const base = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
	if (!withTime) return base;
	return `${base}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function currentCurrencySymbol(): string {
	return currencySymbol(settings.current.currency_code);
}
