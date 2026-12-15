<script lang="ts">
import type { DateValue } from "@internationalized/date";
import { ChevronLeft, ChevronRight } from "@lucide/svelte";
import { Calendar as CalendarPrimitive } from "bits-ui";
import { buttonVariants } from "#lib/components/ui/button/button.svelte";
import { cn } from "#lib/utils/cn.js";

type Props = {
	value?: DateValue | undefined;
	placeholder?: DateValue | undefined;
	class?: string;
	weekdayFormat?: "narrow" | "short" | "long";
	onValueChange?: ((value: DateValue | undefined) => void) | undefined;
};

let {
	value = $bindable(),
	placeholder = $bindable(),
	class: className,
	weekdayFormat = "short",
	onValueChange,
}: Props = $props();
</script>

<CalendarPrimitive.Root
	{...(value !== undefined ? { value } : {})}
	{...(placeholder !== undefined ? { placeholder } : {})}
	{weekdayFormat}
	class={cn("p-3", className)}
	{...(onValueChange ? { onValueChange } : {})}
	type="single"
>
	{#snippet children({ months, weekdays })}
		{@const navBtn = cn(buttonVariants({ variant: "outline" }), "h-7 w-7 bg-transparent p-0 opacity-50 hover:opacity-100")}
		<CalendarPrimitive.Header class="relative flex w-full items-center justify-between pt-1">
			<CalendarPrimitive.PrevButton class={navBtn}>
				<ChevronLeft class="h-4 w-4" />
			</CalendarPrimitive.PrevButton>
			<CalendarPrimitive.Heading class="text-sm font-medium" />
			<CalendarPrimitive.NextButton class={navBtn}>
				<ChevronRight class="h-4 w-4" />
			</CalendarPrimitive.NextButton>
		</CalendarPrimitive.Header>
		<div class="flex flex-col space-y-4 pt-4 sm:flex-row sm:space-x-4 sm:space-y-0">
			{#each months as month (month.value.toString())}
				<CalendarPrimitive.Grid class="w-full border-collapse space-y-1">
					<CalendarPrimitive.GridHead>
						<CalendarPrimitive.GridRow class="flex">
							{#each weekdays as weekday, i (i)}
								<CalendarPrimitive.HeadCell
									class="w-9 rounded-md text-[0.8rem] font-normal text-muted-foreground"
								>
									{weekday.slice(0, 2)}
								</CalendarPrimitive.HeadCell>
							{/each}
						</CalendarPrimitive.GridRow>
					</CalendarPrimitive.GridHead>
					<CalendarPrimitive.GridBody>
						{#each month.weeks as weekDates, wi (wi)}
							<CalendarPrimitive.GridRow class="mt-2 flex w-full">
								{#each weekDates as date, di (di)}
									<CalendarPrimitive.Cell {date} month={month.value} class="relative p-0 text-center text-sm">
										<CalendarPrimitive.Day
											class={cn(
												buttonVariants({ variant: "ghost" }),
												"h-9 w-9 p-0 font-normal",
												"data-[selected]:bg-primary data-[selected]:text-primary-foreground data-[selected]:opacity-100",
												"data-[today]:bg-accent data-[today]:text-accent-foreground",
												"data-[outside-month]:pointer-events-none data-[outside-month]:text-muted-foreground data-[outside-month]:opacity-50",
												"data-[disabled]:text-muted-foreground data-[disabled]:opacity-50",
												"data-[unavailable]:text-destructive data-[unavailable]:line-through",
												"hover:bg-accent hover:text-accent-foreground",
												"focus-visible:ring-ring focus-visible:ring-offset-2"
											)}
										/>
									</CalendarPrimitive.Cell>
								{/each}
							</CalendarPrimitive.GridRow>
						{/each}
					</CalendarPrimitive.GridBody>
				</CalendarPrimitive.Grid>
			{/each}
		</div>
	{/snippet}
</CalendarPrimitive.Root>
