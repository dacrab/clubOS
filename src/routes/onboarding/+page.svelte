<script lang="ts">
import { Building2, Check, Loader2, Mail, MapPin, Phone } from "@lucide/svelte";
import { toast } from "svelte-sonner";
import PlanSelector from "#lib/components/features/plan-selector.svelte";
import Header from "#lib/components/layout/header.svelte";
import Button from "#lib/components/ui/button/button.svelte";
import Card, {
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "#lib/components/ui/card/card.svelte";
import Input from "#lib/components/ui/input/input.svelte";
import Label from "#lib/components/ui/label/label.svelte";
import Select from "#lib/components/ui/select/select.svelte";
import SelectContent from "#lib/components/ui/select/select-content.svelte";
import SelectItem from "#lib/components/ui/select/select-item.svelte";
import SelectTrigger from "#lib/components/ui/select/select-trigger.svelte";
import type { PlanId } from "#lib/config/plans.js";
import { t } from "#lib/i18n/index.svelte.js";
import { DEFAULT_TIMEZONE } from "#lib/types/database.js";
import { startCheckout } from "#lib/utils/checkout.js";
import { isRecord } from "#lib/utils/helpers.js";

type Step = 1 | 2 | 3;

const { data } = $props();

let currentStep = $state<Step>(1);
let loading = $state(false);
let completed = $state(false);
let selectedPlan = $state<PlanId | null>(null);

let tenantName = $state("");
let facilityName = $state("");
let facilityAddress = $state("");
let facilityPhone = $state("");
let facilityEmail = $state("");
let timezone = $state(DEFAULT_TIMEZONE);

const TIMEZONES = [
	{ value: "Europe/Athens", label: "Athens (GMT+2/+3)" },
	{ value: "Europe/London", label: "London (GMT+0/+1)" },
	{ value: "Europe/Paris", label: "Paris (GMT+1/+2)" },
	{ value: "Europe/Berlin", label: "Berlin (GMT+1/+2)" },
	{ value: "America/New_York", label: "New York (GMT-5/-4)" },
	{ value: "America/Los_Angeles", label: "Los Angeles (GMT-8/-7)" },
];

const STEPS = [
	{ number: 1, title: t("onboarding.step1Title"), description: t("onboarding.step1Desc") },
	{ number: 2, title: t("onboarding.step2Title"), description: t("onboarding.step2Desc") },
	{ number: 3, title: t("onboarding.step3Title"), description: t("onboarding.step3Desc") },
] as const;

const currentStepMeta = $derived(STEPS[currentStep - 1] ?? STEPS[0]);

function nextStep(): void {
	if (currentStep === 1 && !tenantName) {
		toast.error(t("onboarding.enterBusinessName"));
		return;
	}
	if (currentStep === 2 && !facilityName) {
		toast.error(t("onboarding.enterFacilityName"));
		return;
	}
	if (currentStep === 1) currentStep = 2;
	else if (currentStep === 2) currentStep = 3;
}

function prevStep(): void {
	if (currentStep === 3) currentStep = 2;
	else if (currentStep === 2) currentStep = 1;
}

function payload() {
	return {
		tenant: { name: tenantName, slug: tenantName.toLowerCase().replace(/[^a-z0-9]+/g, "-") },
		facility: {
			name: facilityName,
			address: facilityAddress || null,
			phone: facilityPhone || null,
			email: facilityEmail || null,
			timezone,
		},
	};
}

async function completeOnboarding(): Promise<void> {
	const res = await fetch("/api/onboarding/complete", {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify(payload()),
	});
	const result: unknown = await res.json();
	if (!res.ok) {
		const error = isRecord(result) ? result["error"] : undefined;
		throw new Error(typeof error === "string" ? error : t("common.error"));
	}
}

async function handlePlanSelect(planId: PlanId): Promise<void> {
	selectedPlan = planId;
	const plan = data.plans.find((p: { id: PlanId }) => p.id === planId);
	if (!plan) return;

	loading = true;
	try {
		await completeOnboarding();
		window.location.href = await startCheckout(plan.id);
	} catch (err) {
		toast.error(err instanceof Error ? err.message : t("common.error"));
		loading = false;
	}
}

async function skipPaymentForNow(): Promise<void> {
	loading = true;
	try {
		await completeOnboarding();
		completed = true;
		toast.success(t("onboarding.completed"));
		setTimeout(() => {
			window.location.href = "/admin";
		}, 2000);
	} catch (err) {
		toast.error(err instanceof Error ? err.message : t("common.error"));
	} finally {
		loading = false;
	}
}
</script>

<div class="page-public">
	<Header public />

	<main class="flex flex-1 items-center justify-center p-4">
		{#if completed}
			<Card class="w-full max-w-md text-center">
				<CardContent class="pt-8">
					<div class="mx-auto mb-4 flex h-16 w-16 flex-center justify-center rounded-full bg-success/10"><Check class="h-8 w-8 text-success" /></div>
					<h2 class="text-2xl font-bold">{t("onboarding.welcomeTitle")}</h2>
					<p class="mt-2 text-muted-foreground">{t("onboarding.welcomeDesc")}</p>
					<div class="mt-6 flex-center justify-center gap-2 text-muted-foreground"><Loader2 class="icon-sm animate-spin" /><span>{t("onboarding.redirecting")}</span></div>
				</CardContent>
			</Card>
		{:else}
			<div class="w-full max-w-2xl">
				<div class="mb-8 flex-center justify-between">
					{#each STEPS as step, i (step.number)}
						<div class="flex flex-1 flex-center">
							<div class="flex-center gap-3">
								<div class="flex h-10 w-10 flex-center justify-center rounded-full transition-all {currentStep >= step.number ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}">
									{#if currentStep > step.number}<Check class="icon-md" />{:else}{step.number}{/if}
								</div>
								<div class="hidden sm:block"><p class="text-sm font-medium">{step.title}</p><p class="text-xs text-muted-foreground">{step.description}</p></div>
							</div>
							{#if i < STEPS.length - 1}<div class="mx-4 h-0.5 flex-1 {currentStep > step.number ? 'bg-primary' : 'bg-muted'}"></div>{/if}
						</div>
					{/each}
				</div>

				<Card>
					<CardHeader><CardTitle>{currentStepMeta.title}</CardTitle><CardDescription>{currentStepMeta.description}</CardDescription></CardHeader>
					<CardContent>
						{#if currentStep === 1}
							<div class="space-y-2">
								<Label for="tenantName">{t("onboarding.businessName")} *</Label>
								<div class="relative"><Building2 class="absolute left-3 top-1/2 icon-sm -translate-y-1/2 text-muted-foreground" /><Input id="tenantName" class="pl-10" placeholder={t("onboarding.businessNamePlaceholder")} bind:value={tenantName} required /></div>
							</div>
						{:else if currentStep === 2}
							<div class="space-y-4">
								<div class="space-y-2">
									<Label for="facilityName">{t("onboarding.facilityName")} *</Label>
									<div class="relative"><Building2 class="absolute left-3 top-1/2 icon-sm -translate-y-1/2 text-muted-foreground" /><Input id="facilityName" class="pl-10" placeholder={t("onboarding.facilityNamePlaceholder")} bind:value={facilityName} required /></div>
								</div>
								<div class="space-y-2">
									<Label for="facilityAddress">{t("onboarding.address")}</Label>
									<div class="relative"><MapPin class="absolute left-3 top-1/2 icon-sm -translate-y-1/2 text-muted-foreground" /><Input id="facilityAddress" class="pl-10" placeholder={t("onboarding.addressPlaceholder")} bind:value={facilityAddress} /></div>
								</div>
								<div class="grid gap-4 sm:grid-cols-2">
									<div class="space-y-2"><Label for="facilityPhone">{t("onboarding.phone")}</Label><div class="relative"><Phone class="absolute left-3 top-1/2 icon-sm -translate-y-1/2 text-muted-foreground" /><Input id="facilityPhone" class="pl-10" type="tel" placeholder="+30 210 1234567" bind:value={facilityPhone} /></div></div>
									<div class="space-y-2"><Label for="facilityEmail">{t("onboarding.email")}</Label><div class="relative"><Mail class="absolute left-3 top-1/2 icon-sm -translate-y-1/2 text-muted-foreground" /><Input id="facilityEmail" class="pl-10" type="email" placeholder="contact@facility.com" bind:value={facilityEmail} /></div></div>
								</div>
							</div>
						{:else}
							<div class="space-y-4">
								<div class="space-y-2">
									<Label>{t("onboarding.timezone")}</Label>
									<Select value={timezone} onValueChange={(v) => timezone = v || DEFAULT_TIMEZONE}>
										<SelectTrigger selected={TIMEZONES.find((tz) => tz.value === timezone)?.label ?? ""} />
										<SelectContent>{#each TIMEZONES as tz (tz.value)}<SelectItem value={tz.value}>{tz.label}</SelectItem>{/each}</SelectContent>
									</Select>
								</div>
								<div class="pt-4 border-t">
									<h4 class="font-medium mb-4">{t("onboarding.choosePlan")}</h4>
									<PlanSelector plans={data.plans} {loading} {selectedPlan} onSelect={handlePlanSelect} variant="list" />
								</div>
							</div>
						{/if}
					</CardContent>
					<div class="flex justify-between border-t p-6">
						<Button variant="outline" onclick={prevStep} disabled={currentStep === 1 || loading}>{t("common.previous")}</Button>
						{#if currentStep < 3}
							<Button onclick={nextStep}>{t("common.next")}</Button>
						{:else}
							<Button variant="ghost" onclick={skipPaymentForNow} disabled={loading}>{#if loading}<Loader2 class="mr-2 icon-sm animate-spin" />{/if}{t("onboarding.skipForNow")}</Button>
						{/if}
					</div>
				</Card>
			</div>
		{/if}
	</main>
</div>
