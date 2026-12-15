<script lang="ts">
import { DropdownMenu as DropdownMenuPrimitive } from "bits-ui";
import type { Snippet } from "svelte";

type Props = { children?: Snippet };

let { children }: Props = $props();
</script>

<DropdownMenuPrimitive.Root>
	{@render children?.()}
</DropdownMenuPrimitive.Root>
