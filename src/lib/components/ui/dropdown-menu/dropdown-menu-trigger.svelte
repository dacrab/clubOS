<script lang="ts">
import { DropdownMenu as DropdownMenuPrimitive } from "bits-ui";
import type { Snippet } from "svelte";
import {
	type ButtonSize,
	type ButtonVariant,
	buttonVariants,
} from "#lib/components/ui/button/button.svelte";

type Props = DropdownMenuPrimitive.TriggerProps & {
	class?: string;
	children?: Snippet;
	variant?: ButtonVariant;
	size?: ButtonSize;
};

let {
	class: className = "",
	children,
	variant = "ghost",
	size = "icon",
	...restProps
}: Props = $props();
</script>

<DropdownMenuPrimitive.Trigger class={buttonVariants({ variant, size, class: className })} {...restProps}>
	{@render children?.()}
</DropdownMenuPrimitive.Trigger>
