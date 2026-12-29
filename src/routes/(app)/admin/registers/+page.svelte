<script lang="ts">
import { ChevronDown, ChevronUp, DollarSign } from "@lucide/svelte";
import { toast } from "svelte-sonner";
import OrderDetailsDialog from "#lib/components/features/order-details-dialog.svelte";
import OrderRow from "#lib/components/features/order-row.svelte";
import EmptyState from "#lib/components/layout/empty-state.svelte";
import PageHeader from "#lib/components/layout/page-header.svelte";
import Badge from "#lib/components/ui/badge/badge.svelte";
import Button from "#lib/components/ui/button/button.svelte";
import Card from "#lib/components/ui/card/card.svelte";
import CardContent from "#lib/components/ui/card/card-content.svelte";
import CardHeader from "#lib/components/ui/card/card-header.svelte";
import CardTitle from "#lib/components/ui/card/card-title.svelte";
import Pagination from "#lib/components/ui/pagination/pagination.svelte";
import Table from "#lib/components/ui/table/table.svelte";
import TableBody from "#lib/components/ui/table/table-body.svelte";
import TableHead from "#lib/components/ui/table/table-head.svelte";
import TableHeader from "#lib/components/ui/table/table-header.svelte";
import TableRow from "#lib/components/ui/table/table-row.svelte";
import { t } from "#lib/i18n/index.svelte.js";
import type { OrderView } from "#lib/types/database.js";
import { fmtCurrency, fmtDate } from "#lib/utils/format.js";

const { data } = $props();

let selectedOrder = $state<OrderView | null>(null);
let showDialog = $state(false);
let expandedSession = $state<string | null>(null);
let sessionOrders = $state<Record<string, OrderView[]>>({});
let loadingSession = $state<string | null>(null);

async function toggleSession(sessionId: string, orderCount: number): Promise<void> {
	if (orderCount === 0) return;
	if (expandedSession === sessionId) {
		expandedSession = null;
		return;
	}
	expandedSession = sessionId;
	if (sessionOrders[sessionId]) return;
	loadingSession = sessionId;
	try {
		const res = await fetch(`/api/register-sessions/${sessionId}/orders`);
		if (!res.ok) throw new Error();
		const orders: OrderView[] = await res.json();
		sessionOrders = { ...sessionOrders, [sessionId]: orders };
	} catch {
		toast.error(t("common.error"));
		expandedSession = null;
	} finally {
		loadingSession = null;
	}
}
</script>

<div class="space-y-6">
	<PageHeader title={t("register.title")} description={t("register.subtitle")} />

	{#if data.sessions.length === 0}
		<Card><CardContent class="pt-6"><EmptyState title={t("register.empty.title")} description={t("register.empty.description")} icon={DollarSign} /></CardContent></Card>
	{:else}
		<div class="space-y-4">
			{#each data.sessions as session (session.id)}
				{@const orders = sessionOrders[session.id] ?? []}
				{@const expanded = expandedSession === session.id}
				{@const loading = loadingSession === session.id}
				<Card>
					<CardHeader class="pb-3">
						<div class="flex items-center justify-between">
							<div class="space-y-1">
								<CardTitle class="text-base flex items-center gap-2">
									{fmtDate(session.openedAt ?? "")}
									<Badge variant={session.closedAt ? "secondary" : "success"}>{t(session.closedAt ? "register.sessionClosed" : "register.sessionOpen")}</Badge>
								</CardTitle>
								<p class="text-sm text-muted-foreground">{session.orderCount} {t("nav.orders").toLowerCase()} · {fmtCurrency(session.orderTotal)}</p>
							</div>
							<Button variant="ghost" size="sm" onclick={() => toggleSession(session.id, session.orderCount)} disabled={session.orderCount === 0}>
								{#if expanded}<ChevronUp class="h-4 w-4" />{:else}<ChevronDown class="h-4 w-4" />{/if}
								<span>{t("orders.viewItems")}</span>
							</Button>
						</div>
					</CardHeader>
					{#if expanded}
						<CardContent class="pt-0">
							{#if loading}
								<p class="text-sm text-muted-foreground">{t("common.loading")}</p>
							{:else if orders.length > 0}
								<div class="rounded-lg border"><Table>
									<TableHeader><TableRow><TableHead>{t("orders.orderNumber")}</TableHead><TableHead>{t("date.date")}</TableHead><TableHead>{t("orders.items")}</TableHead><TableHead>{t("orders.total")}</TableHead><TableHead class="w-16"></TableHead></TableRow></TableHeader>
									<TableBody>
										{#each orders as order (order.id)}
											<OrderRow {order} onSelect={() => { selectedOrder = order; showDialog = true; }} />
										{/each}
									</TableBody>
								</Table></div>
							{/if}
						</CardContent>
					{/if}
				</Card>
			{/each}
		</div>
		<Pagination page={data.page} totalPages={data.totalPages} />
	{/if}
</div>

<OrderDetailsDialog bind:open={showDialog} order={selectedOrder} />
