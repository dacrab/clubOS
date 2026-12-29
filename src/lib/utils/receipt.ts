import { i18n, t } from "#lib/i18n/index.svelte.js";
import type { CartItem } from "#lib/types/database.js";
import { fmtCurrency } from "#lib/utils/format.js";
import { shortId } from "#lib/utils/helpers.js";

export interface ReceiptData {
	items: CartItem[];
	total: number;
	discount: number;
	couponCount: number;
	orderId: string;
}

const STYLES = `
body{font-family:monospace;font-size:12px;padding:10px;max-width:280px}
h2{text-align:center;margin:0 0 10px}
hr{border:none;border-top:1px dashed #000;margin:8px 0}
.item{display:flex;justify-content:space-between}
.total{font-weight:bold;font-size:14px}
.center{text-align:center}
`;

/** Render a receipt in a hidden iframe and trigger the browser print dialog. */
export function printReceipt(data: ReceiptData): void {
	if (!data.items.length) return;

	const iframe = document.createElement("iframe");
	iframe.style.cssText = "position:fixed;width:0;height:0;border:0";
	document.body.append(iframe);

	const doc = iframe.contentDocument;
	if (!doc) {
		iframe.remove();
		return;
	}
	doc.title = t("orders.receipt");

	const style = doc.createElement("style");
	style.textContent = STYLES;
	doc.head.append(style);

	const heading = doc.createElement("h2");
	heading.textContent = t("orders.receipt");
	const date = doc.createElement("p");
	date.className = "center";
	date.textContent = new Date().toLocaleString(i18n.locale);
	doc.body.append(heading, date, doc.createElement("hr"));

	const addLine = (label: string, value: string, className = "item") => {
		const row = doc.createElement("div");
		row.className = className;
		const left = doc.createElement("span");
		left.textContent = label;
		const right = doc.createElement("span");
		right.textContent = value;
		row.append(left, right);
		doc.body.append(row);
	};

	for (const item of data.items) {
		const label = `${item.quantity}x ${item.product.name}${item.isTreat ? ` (${t("orders.treat")})` : ""}`;
		const value = item.isTreat ? "-" : fmtCurrency(item.product.price * item.quantity);
		addLine(label, value);
	}

	doc.body.append(doc.createElement("hr"));
	addLine(t("orders.subtotal"), fmtCurrency(data.total + data.discount));
	if (data.discount > 0) {
		addLine(
			`${t("orders.discount")} (${data.couponCount} ${t("orders.coupons").toLowerCase()})`,
			`-${fmtCurrency(data.discount)}`,
		);
	}
	addLine(t("orders.total"), fmtCurrency(data.total), "item total");

	doc.body.append(doc.createElement("hr"));
	const thanks = doc.createElement("p");
	thanks.className = "center";
	thanks.textContent = t("orders.thankYou");
	const orderNum = doc.createElement("p");
	orderNum.className = "center";
	orderNum.textContent = `#${shortId(data.orderId)}`;
	doc.body.append(thanks, orderNum);

	const win = iframe.contentWindow;
	const cleanup = () => iframe.remove();
	win?.addEventListener("afterprint", cleanup, { once: true });
	win?.focus();
	win?.print();
	setTimeout(cleanup, 1000);
}
