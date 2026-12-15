<script lang="ts" module>
import TableBody from "./table-body.svelte";
import TableCell from "./table-cell.svelte";
import TableHead from "./table-head.svelte";
import TableHeader from "./table-header.svelte";
import TableRow from "./table-row.svelte";

export { TableBody, TableCell, TableHead, TableHeader, TableRow };
</script>

<script lang="ts">
	import { cn } from "#lib/utils/cn.js";
	import type { Snippet } from "svelte";
	import type { HTMLTableAttributes } from "svelte/elements";

	type Props = HTMLTableAttributes & {
		class?: string;
		children?: Snippet;
	};

	let { class: className = "", children, ...restProps }: Props = $props();
</script>

<div class="relative w-full overflow-auto">
	<table class={cn("w-full caption-bottom text-sm", className)} {...restProps}>
		{@render children?.()}
	</table>
</div>
