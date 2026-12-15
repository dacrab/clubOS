<script lang="ts">
import "../app.css";
import { injectAnalytics } from "@vercel/analytics/sveltekit";
import { injectSpeedInsights } from "@vercel/speed-insights/sveltekit";
import { ClerkProvider } from "svelte-clerk";
import Sonner from "#lib/components/ui/sonner/sonner.svelte";

const { children } = $props();

injectAnalytics();
injectSpeedInsights();
</script>

<ClerkProvider>
	<Sonner />
	{@render children()}
</ClerkProvider>
