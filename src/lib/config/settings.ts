export const DATE_FORMATS = [
	"DD/MM/YYYY",
	"MM/DD/YYYY",
	"YYYY-MM-DD",
	"DD.MM.YYYY",
	"DD-MM-YYYY",
] as const;
export type DateFormat = (typeof DATE_FORMATS)[number];

export const TIME_FORMATS = ["24h", "12h"] as const;
export type TimeFormat = (typeof TIME_FORMATS)[number];

export const CURRENCY_CODES = [
	"EUR",
	"USD",
	"GBP",
	"CHF",
	"PLN",
	"CZK",
	"SEK",
	"NOK",
	"DKK",
] as const;
export type CurrencyCode = (typeof CURRENCY_CODES)[number];

export interface TenantSettings {
	currency_code: CurrencyCode;
	date_format: DateFormat;
	time_format: TimeFormat;
	low_stock_threshold: number;
	coupons_value: number;
	football_fields_count: number;
	appointment_buffer_min: number;
	prevent_overlaps: boolean;
	birthday_duration_min: number;
	football_duration_min: number;
}

export const DEFAULT_SETTINGS: TenantSettings = {
	currency_code: "EUR",
	date_format: "DD/MM/YYYY",
	time_format: "24h",
	low_stock_threshold: 3,
	coupons_value: 2,
	football_fields_count: 2,
	appointment_buffer_min: 15,
	prevent_overlaps: true,
	birthday_duration_min: 180,
	football_duration_min: 120,
};

export const mergeSettings = (s: Partial<TenantSettings> | null): TenantSettings => ({
	...DEFAULT_SETTINGS,
	...(s ?? {}),
});

export const CURRENCY_OPTIONS: readonly {
	value: CurrencyCode;
	labelKey: string;
	symbol: string;
}[] = [
	{ value: "EUR", labelKey: "settings.currencies.EUR", symbol: "€" },
	{ value: "USD", labelKey: "settings.currencies.USD", symbol: "$" },
	{ value: "GBP", labelKey: "settings.currencies.GBP", symbol: "£" },
	{ value: "CHF", labelKey: "settings.currencies.CHF", symbol: "CHF" },
	{ value: "PLN", labelKey: "settings.currencies.PLN", symbol: "zł" },
	{ value: "CZK", labelKey: "settings.currencies.CZK", symbol: "Kč" },
	{ value: "SEK", labelKey: "settings.currencies.SEK", symbol: "kr" },
	{ value: "NOK", labelKey: "settings.currencies.NOK", symbol: "kr" },
	{ value: "DKK", labelKey: "settings.currencies.DKK", symbol: "kr" },
];

/** Display symbol for a currency code, falling back to the default currency. */
export const currencySymbol = (code: string | undefined): string =>
	CURRENCY_OPTIONS.find((c) => c.value === code)?.symbol ?? "€";

export const DATE_FORMAT_OPTIONS: readonly { value: DateFormat; labelKey: string }[] = [
	{ value: "DD/MM/YYYY", labelKey: "settings.dateFormats.DDMMYYYY" },
	{ value: "MM/DD/YYYY", labelKey: "settings.dateFormats.MMDDYYYY" },
	{ value: "YYYY-MM-DD", labelKey: "settings.dateFormats.YYYYMMDD" },
	{ value: "DD.MM.YYYY", labelKey: "settings.dateFormats.DDMMYYYY_DOT" },
	{ value: "DD-MM-YYYY", labelKey: "settings.dateFormats.DDMMYYYY_DASH" },
];

export const TIME_FORMAT_OPTIONS: readonly { value: TimeFormat; labelKey: string }[] = [
	{ value: "24h", labelKey: "settings.timeFormats.24h" },
	{ value: "12h", labelKey: "settings.timeFormats.12h" },
];
