<script lang="ts">
import { Pencil, Plus, Trash2, Users } from "@lucide/svelte";
import EmptyState from "#lib/components/layout/empty-state.svelte";
import PageHeader from "#lib/components/layout/page-header.svelte";
import Badge from "#lib/components/ui/badge/badge.svelte";
import Button from "#lib/components/ui/button/button.svelte";
import Card from "#lib/components/ui/card/card.svelte";
import CardContent from "#lib/components/ui/card/card-content.svelte";
import ConfirmDelete from "#lib/components/ui/confirm-delete/confirm-delete.svelte";
import FormDialog from "#lib/components/ui/form-dialog/form-dialog.svelte";
import Input from "#lib/components/ui/input/input.svelte";
import Label from "#lib/components/ui/label/label.svelte";
import Select from "#lib/components/ui/select/select.svelte";
import SelectContent from "#lib/components/ui/select/select-content.svelte";
import SelectItem from "#lib/components/ui/select/select-item.svelte";
import SelectTrigger from "#lib/components/ui/select/select-trigger.svelte";
import Table from "#lib/components/ui/table/table.svelte";
import TableBody from "#lib/components/ui/table/table-body.svelte";
import TableCell from "#lib/components/ui/table/table-cell.svelte";
import TableHead from "#lib/components/ui/table/table-head.svelte";
import TableHeader from "#lib/components/ui/table/table-header.svelte";
import TableRow from "#lib/components/ui/table/table-row.svelte";
import { t } from "#lib/i18n/index.svelte.js";
import {
	MEMBER_ROLES,
	type MemberRole,
	type UserForm,
	type UserView,
} from "#lib/types/database.js";
import { apiRequest } from "#lib/utils/api.js";
import { runCrud } from "#lib/utils/crud.js";
import { getRoleBadgeVariant } from "#lib/utils/helpers.js";

const { data } = $props();

const getRoleLabel = (role: MemberRole): string => t(`users.roles.${role}`);
const blankForm = (): UserForm => ({ fullName: "", email: "", password: "", role: "staff" });

let open = $state(false);
let editing = $state<UserView | null>(null);
let form = $state<UserForm>(blankForm());
let saving = $state(false);

let deleteTarget = $state<UserView | null>(null);
let deleteOpen = $state(false);

function openCreate(): void {
	editing = null;
	form = blankForm();
	open = true;
}

function openEdit(user: UserView): void {
	editing = user;
	form = { fullName: user.fullName ?? "", email: user.email, password: "", role: user.role };
	open = true;
}

async function save(): Promise<void> {
	saving = true;
	const payload = {
		...(editing && { id: editing.id }),
		fullName: form.fullName,
		role: form.role,
		...(form.password && { password: form.password }),
		...(!editing && { email: form.email }),
	};
	const ok = await runCrud(async () => {
		await apiRequest("/api/admin/users", editing ? "PATCH" : "POST", payload);
	});
	if (ok) open = false;
	saving = false;
}

async function confirmRemove(): Promise<void> {
	if (!deleteTarget) return;
	const target = deleteTarget;
	const ok = await runCrud(async () => {
		await apiRequest("/api/admin/users", "DELETE", { id: target.id });
	});
	if (ok) deleteOpen = false;
}
</script>

<div class="space-y-6">
	<PageHeader title={t("users.title")} description={t("users.subtitle")}>
		{#snippet actions()}<Button onclick={openCreate}><Plus class="mr-2 h-4 w-4" />{t("users.addUser")}</Button>{/snippet}
	</PageHeader>

	{#if data.users.length === 0}
		<Card><CardContent class="pt-6">
			<EmptyState title={t("users.empty.title")} description={t("users.empty.description")} icon={Users}>
				{#snippet actions()}<Button onclick={openCreate}><Plus class="mr-2 h-4 w-4" />{t("users.addUser")}</Button>{/snippet}
			</EmptyState>
		</CardContent></Card>
	{:else}
		<Card>
			<Table>
				<TableHeader><TableRow>
					<TableHead>{t("users.fullName")}</TableHead>
					<TableHead>{t("users.email")}</TableHead>
					<TableHead>{t("users.role")}</TableHead>
					<TableHead class="w-24">{t("common.actions")}</TableHead>
				</TableRow></TableHeader>
				<TableBody>
					{#each data.users as user (user.id)}
						<TableRow>
							<TableCell class="font-medium">{user.fullName ?? "-"}</TableCell>
							<TableCell class="text-muted-foreground">{user.email}</TableCell>
							<TableCell><Badge variant={getRoleBadgeVariant(user.role)}>{getRoleLabel(user.role)}</Badge></TableCell>
							<TableCell>
								<div class="flex items-center gap-1">
									<Button variant="ghost" size="icon-sm" onclick={() => openEdit(user)} aria-label={t("common.edit")}><Pencil class="h-4 w-4" /></Button>
									{#if user.role !== "owner"}
										<Button variant="ghost" size="icon-sm" onclick={() => { deleteTarget = user; deleteOpen = true; }} aria-label={t("common.delete")}><Trash2 class="h-4 w-4" /></Button>
									{/if}
								</div>
							</TableCell>
						</TableRow>
					{/each}
				</TableBody>
			</Table>
		</Card>
	{/if}
</div>

<FormDialog bind:open title={editing ? t("users.editUser") : t("users.addUser")} {saving} onsubmit={save} onclose={() => open = false}>
	<div class="space-y-2"><Label for="full_name">{t("users.fullName")}</Label><Input id="full_name" bind:value={form.fullName} required /></div>
	{#if !editing}
		<div class="space-y-2"><Label for="email">{t("users.email")}</Label><Input id="email" type="email" bind:value={form.email} required /></div>
	{/if}
	<div class="space-y-2">
		<Label for="password">{editing ? t("users.changePassword") : t("auth.password")}</Label>
		<Input id="password" type="password" bind:value={form.password} placeholder={editing ? t("users.leaveBlank") : ""} required={!editing} />
	</div>
	<div class="space-y-2">
		<Label>{t("users.role")}</Label>
		<Select bind:value={form.role}>
			<SelectTrigger selected={getRoleLabel(form.role)} />
			<SelectContent>{#each MEMBER_ROLES as role (role)}<SelectItem value={role}>{getRoleLabel(role)}</SelectItem>{/each}</SelectContent>
		</Select>
	</div>
</FormDialog>

<ConfirmDelete bind:open={deleteOpen} name={deleteTarget?.fullName ?? deleteTarget?.email ?? ""} onconfirm={confirmRemove} oncancel={() => deleteOpen = false} />
