<script lang="ts">
import { DropdownMenu as DropdownMenuPrimitive } from "bits-ui";
import type { Snippet } from "svelte";

type Props = {
	onSelect?: (() => void) | undefined;
	children?: Snippet;
};

let { onSelect, children }: Props = $props();
</script>

<DropdownMenuPrimitive.Item
	{...(onSelect ? { onSelect: () => onSelect() } : {})}
	class="relative flex cursor-default select-none items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-none transition-colors focus:bg-accent focus:text-accent-foreground data-[disabled]:pointer-events-none data-[disabled]:opacity-50 [&>svg]:size-4 [&>svg]:shrink-0"
>
	{@render children?.()}
</DropdownMenuPrimitive.Item>
