<script lang="ts">
import { Gift } from "@lucide/svelte";
import Badge from "#lib/components/ui/badge/badge.svelte";
import Dialog from "#lib/components/ui/dialog/dialog.svelte";
import DialogContent from "#lib/components/ui/dialog/dialog-content.svelte";
import DialogHeader from "#lib/components/ui/dialog/dialog-header.svelte";
import DialogTitle from "#lib/components/ui/dialog/dialog-title.svelte";
import Separator from "#lib/components/ui/separator/separator.svelte";
import Table from "#lib/components/ui/table/table.svelte";
import TableBody from "#lib/components/ui/table/table-body.svelte";
import TableCell from "#lib/components/ui/table/table-cell.svelte";
import TableHead from "#lib/components/ui/table/table-head.svelte";
import TableHeader from "#lib/components/ui/table/table-header.svelte";
import TableRow from "#lib/components/ui/table/table-row.svelte";
import { t } from "#lib/i18n/index.svelte.js";
import type { OrderView } from "#lib/types/database.js";
import { fmtCurrency, fmtDate } from "#lib/utils/format.js";
import { getActiveOrderItems, shortId } from "#lib/utils/helpers.js";

type Props = {
	open: boolean;
	order: OrderView | null;
};

let { open = $bindable(), order }: Props = $props();
</script>

<Dialog bind:open>
	<DialogContent class="max-w-2xl">
		<DialogHeader>
			<DialogTitle>{t("orders.orderDetails")} #{order ? shortId(order.id) : ""}</DialogTitle>
		</DialogHeader>
		{#if order}
			<div class="space-y-4">
				<div class="text-sm text-muted-foreground">{fmtDate(order.createdAt)}</div>
				<div class="rounded-lg border">
					<Table>
						<TableHeader>
							<TableRow>
								<TableHead>{t("orders.product")}</TableHead>
								<TableHead class="text-center">{t("orders.quantity")}</TableHead>
								<TableHead class="text-right">{t("orders.unitPrice")}</TableHead>
								<TableHead class="text-right">{t("orders.lineTotal")}</TableHead>
							</TableRow>
						</TableHeader>
						<TableBody>
							{#each getActiveOrderItems(order.orderItems) as item (item.id)}
								<TableRow>
									<TableCell>
										<div class="flex items-center gap-2">
											{item.productRef?.name ?? t("orders.unknown")}
											{#if item.isTreat}
												<Badge variant="secondary" class="text-xs">
													<Gift class="h-3 w-3 mr-1" />{t("orders.treat")}
												</Badge>
											{/if}
										</div>
									</TableCell>
									<TableCell class="text-center">{item.quantity}</TableCell>
									<TableCell class="text-right">{fmtCurrency(item.unitPrice)}</TableCell>
									<TableCell class="text-right">{item.isTreat ? "-" : fmtCurrency(item.lineTotal)}</TableCell>
								</TableRow>
							{:else}
								<TableRow>
									<TableCell colspan={4} class="text-center text-muted-foreground py-8">
										{t("orders.noItems")}
									</TableCell>
								</TableRow>
							{/each}
						</TableBody>
					</Table>
				</div>
				<Separator />
				<div class="space-y-2 text-sm">
					<div class="flex justify-between">
						<span>{t("orders.subtotal")}</span>
						<span>{fmtCurrency(order.subtotal)}</span>
					</div>
					{#if order.discountAmount > 0}
						<div class="flex justify-between text-muted-foreground">
							<span>{t("orders.discount")} ({order.couponCount} {t("orders.coupons").toLowerCase()})</span>
							<span>-{fmtCurrency(order.discountAmount)}</span>
						</div>
					{/if}
					<Separator />
					<div class="flex justify-between text-lg font-bold">
						<span>{t("orders.total")}</span>
						<span>{fmtCurrency(order.totalAmount)}</span>
					</div>
				</div>
			</div>
		{/if}
	</DialogContent>
</Dialog>
