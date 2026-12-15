<script lang="ts">
import { Popover as PopoverPrimitive } from "bits-ui";
import type { Snippet } from "svelte";
import { cn } from "#lib/utils/cn.js";

type Props = {
	class?: string;
	children?: Snippet;
	align?: "start" | "center" | "end";
};

let { class: className, children, align = "center" }: Props = $props();
</script>

<PopoverPrimitive.Portal>
	<PopoverPrimitive.Content
		{align}
		sideOffset={4}
		class={cn(
			"popover-anim z-50 w-auto rounded-md border bg-popover p-4 text-popover-foreground shadow-md outline-none",
			className
		)}
	>
		{@render children?.()}
	</PopoverPrimitive.Content>
</PopoverPrimitive.Portal>
