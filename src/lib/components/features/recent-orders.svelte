<script lang="ts">
import { Eye } from "@lucide/svelte";
import OrderDetailsDialog from "#lib/components/features/order-details-dialog.svelte";
import Badge from "#lib/components/ui/badge/badge.svelte";
import Card from "#lib/components/ui/card/card.svelte";
import CardContent from "#lib/components/ui/card/card-content.svelte";
import CardHeader from "#lib/components/ui/card/card-header.svelte";
import CardTitle from "#lib/components/ui/card/card-title.svelte";
import { t } from "#lib/i18n/index.svelte.js";
import type { OrderView } from "#lib/types/database.js";
import { fmtCurrency, fmtDate } from "#lib/utils/format.js";
import { getActiveOrderItems, shortId } from "#lib/utils/helpers.js";

type Props = { orders: OrderView[] };

let { orders }: Props = $props();
let selectedOrder = $state<OrderView | null>(null);
let showDialog = $state(false);
</script>

<Card>
	<CardHeader><CardTitle>{t("dashboard.recentOrders")}</CardTitle></CardHeader>
	<CardContent>
		{#if orders.length === 0}
			<p class="text-sm text-muted-foreground">{t("orders.empty.description")}</p>
		{:else}
			<div class="space-y-2">
				{#each orders as order (order.id)}
					{@const itemCount = getActiveOrderItems(order.orderItems).length}
					<button type="button" class="flex w-full items-center justify-between rounded-lg border p-3 text-left transition-colors hover:bg-muted/50" onclick={() => { selectedOrder = order; showDialog = true; }}>
						<div class="flex items-center gap-3">
							<div>
								<div class="flex items-center gap-2">
									<p class="font-medium">#{shortId(order.id)}</p>
									{#if itemCount > 0}<Badge variant="outline" class="text-xs">{itemCount} {t("orders.itemsCount")}</Badge>{/if}
								</div>
								<p class="text-sm text-muted-foreground">{fmtDate(order.createdAt)}</p>
							</div>
						</div>
						<div class="flex items-center gap-3"><p class="font-medium">{fmtCurrency(order.totalAmount)}</p><Eye class="h-4 w-4 text-muted-foreground" /></div>
					</button>
				{/each}
			</div>
		{/if}
	</CardContent>
</Card>

<OrderDetailsDialog bind:open={showDialog} order={selectedOrder} />
