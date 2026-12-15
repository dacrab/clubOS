<script lang="ts">
import { Select as SelectPrimitive } from "bits-ui";
import type { Snippet } from "svelte";

type Props = {
	value?: string;
	onValueChange?: (value: string) => void;
	children?: Snippet;
};

let { value = $bindable(""), onValueChange, children }: Props = $props();
</script>

<SelectPrimitive.Root
	type="single"
	{value}
	onValueChange={(v) => { if (v !== undefined) { value = v; onValueChange?.(v); } }}
>
	{@render children?.()}
</SelectPrimitive.Root>
