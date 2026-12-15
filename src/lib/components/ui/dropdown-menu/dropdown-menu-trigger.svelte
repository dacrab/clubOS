<script lang="ts">
import { DropdownMenu as DropdownMenuPrimitive } from "bits-ui";
import type { Snippet } from "svelte";
import { buttonVariants } from "#lib/components/ui/button/button.svelte";

type Props = { children?: Snippet };
let { children }: Props = $props();
</script>

<DropdownMenuPrimitive.Trigger class={buttonVariants({ variant: "ghost", size: "icon" })}>
	{@render children?.()}
</DropdownMenuPrimitive.Trigger>
