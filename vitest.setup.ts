import { beforeEach, vi } from "vitest";

vi.mock("$app/env", () => ({ browser: true }));

vi.mock("$app/navigation", () => ({
	goto: vi.fn(),
	invalidate: vi.fn(),
	invalidateAll: vi.fn(),
	refreshAll: vi.fn(),
	preloadData: vi.fn(),
	preloadCode: vi.fn(),
	afterNavigate: vi.fn(),
	beforeNavigate: vi.fn(),
	pushState: vi.fn(),
	replaceState: vi.fn(),
}));

vi.mock("#lib/state/settings.svelte.js", () => ({
	settings: {
		current: { currency_code: "EUR", date_format: "DD/MM/YYYY", time_format: "24h" },
		setSettings: vi.fn(),
	},
}));

const localStore = new Map<string, string>();
vi.stubGlobal("localStorage", {
	getItem: (k: string) => localStore.get(k) ?? null,
	setItem: (k: string, v: string) => localStore.set(k, String(v)),
	removeItem: (k: string) => localStore.delete(k),
	clear: () => localStore.clear(),
	key: (i: number) => Array.from(localStore.keys())[i] ?? null,
	get length() {
		return localStore.size;
	},
});

vi.stubGlobal(
	"matchMedia",
	vi.fn().mockImplementation((query: string) => ({
		matches: false,
		media: query,
		onchange: null,
		addEventListener: vi.fn(),
		removeEventListener: vi.fn(),
		dispatchEvent: vi.fn(),
	})),
);

beforeEach(() => {
	localStore.clear();
	vi.clearAllMocks();
});
