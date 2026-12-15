<script lang="ts">
import { Check } from "@lucide/svelte";
import { Select as SelectPrimitive } from "bits-ui";
import type { Snippet } from "svelte";

type Props = {
	value: string;
	children?: Snippet;
};

let { value, children: childrenSnippet }: Props = $props();
</script>

<SelectPrimitive.Item
	{value}
	label={value}
	class="relative flex w-full cursor-default select-none items-center rounded-sm py-1.5 pl-2 pr-8 text-sm outline-none focus:bg-accent focus:text-accent-foreground data-[disabled]:pointer-events-none data-[disabled]:opacity-50"
>
	{#snippet children({ selected })}
		<span class="absolute right-2 flex h-3.5 w-3.5 items-center justify-center">
			{#if selected}<Check class="h-4 w-4" />{/if}
		</span>
		{#if childrenSnippet}{@render childrenSnippet()}{/if}
	{/snippet}
</SelectPrimitive.Item>
