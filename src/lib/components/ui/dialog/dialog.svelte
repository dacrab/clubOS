<script lang="ts">
import { Dialog as DialogPrimitive } from "bits-ui";
import type { Snippet } from "svelte";

type Props = {
	open?: boolean;
	children?: Snippet;
};

let { open = $bindable(false), children }: Props = $props();
</script>

<DialogPrimitive.Root bind:open>
	{@render children?.()}
</DialogPrimitive.Root>
