<script lang="ts">
import { injectAnalytics } from "@vercel/analytics/sveltekit";
import { injectSpeedInsights } from "@vercel/speed-insights/sveltekit";
import { ClerkProvider } from "svelte-clerk";

const { children } = $props();

injectAnalytics();
injectSpeedInsights();
</script>

<ClerkProvider>
	{@render children()}
</ClerkProvider>
