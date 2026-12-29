export const PER_PAGE = 25;

export interface PageQuery {
	page: number;
	from: number;
	search: string;
}

/** Parse `?page=` and `?search=` for paginated list pages. */
export function parsePageQuery(url: URL): PageQuery {
	const raw = Number(url.searchParams.get("page") ?? 1);
	const page = Number.isInteger(raw) && raw > 0 ? raw : 1;
	return {
		page,
		from: (page - 1) * PER_PAGE,
		search: url.searchParams.get("search") ?? "",
	};
}

export const pageCount = (total: number): number => Math.ceil(total / PER_PAGE);
