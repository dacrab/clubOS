<script lang="ts">
import "../app.css";
import { inject, pageview } from "@vercel/analytics";
import { injectSpeedInsights } from "@vercel/speed-insights";
import { ClerkProvider } from "svelte-clerk";
import Sonner from "#lib/components/ui/sonner/sonner.svelte";
import { page } from "$app/state";

const { children } = $props();

inject({ framework: "sveltekit", disableAutoTrack: true });
const speedInsights = injectSpeedInsights({ framework: "sveltekit" });

$effect(() => {
	const route = page.route.id;
	if (!route) return;
	pageview({ route, path: page.url.pathname });
	speedInsights?.setRoute(route);
});
</script>

<ClerkProvider>
	<Sonner />
	{@render children()}
</ClerkProvider>
