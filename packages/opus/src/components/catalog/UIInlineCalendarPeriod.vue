<script setup lang="ts">
import { ChevronLeft, ChevronRight } from "@lucide/vue";
import type { DateValue } from "@sectile/temporal/date-field";
import { provideFormBoundary } from "@sectile/vue/form-boundary";
import {
  MonthPickerCell, MonthPickerGrid, MonthPickerInput, MonthPickerNextYear, MonthPickerPreviousYear, MonthPickerRoot,
} from "@sectile/vue/temporal/month-picker";
import { computed, nextTick, ref, useTemplateRef, watch } from "vue";
import UIOpeningIcon from "../UIOpeningIcon.vue";
import UICalendarPeriodHeader from "./UICalendarPeriodHeader.vue";
import { useTemporalDisplay } from "./temporal-display";
import { calendarStyles } from "./calendar-recipe";

const { highlighted, disabled, min, max, labels, week, scope } = defineProps<{
  highlighted: DateValue;
  scope: "calendar" | "range-calendar";
  week?: boolean;
  disabled: boolean;
  min?: DateValue;
  max?: DateValue;
  labels: { monthYear: string; previousYear: string; nextYear: string };
}>();
const emit = defineEmits<{ navigate: [date: DateValue] }>();
const display = useTemporalDisplay();
const period = useTemplateRef<HTMLElement>("period");
const periodOpen = ref(false);
const monthHighlight = ref(highlighted);
const monthPolicies = computed(() => ({
  min: min && { ...min, day: 1 },
  max: max && { ...max, day: 1 },
}));

// Sectile connects the month grid through its input. That input is only for navigation.
provideFormBoundary();

watch(monthHighlight, () => {
  const active = period.value?.ownerDocument.activeElement;
  const grid = active?.closest('[data-scope="month-picker"][role="grid"]');
  if (grid && period.value?.contains(grid)) focusHighlightedCell(grid);
}, { flush: "post" });

function openPeriod() {
  monthHighlight.value = highlighted;
  periodOpen.value = true;
}

function chooseYear(year: number, month: number) {
  if (year === min?.year) month = Math.max(month, min.month);
  if (year === max?.year) month = Math.min(month, max.month);
  monthHighlight.value = { year, month, day: 1 };
}

async function chooseMonth(date: DateValue | null) {
  if (!date) return;
  emit("navigate", date);
  periodOpen.value = false;
  await nextTick();
  focusHighlightedCell(period.value);
}

function focusHighlightedCell(grid: ParentNode | null) {
  grid?.querySelector<HTMLElement>("[role='gridcell'][tabindex='0']")?.focus({ preventScroll: true });
}
</script>

<template>
  <div ref="period">
    <MonthPickerRoot
      v-if="periodOpen"
      default-open
      :position="false"
      :disabled="disabled"
      :policies="monthPolicies"
      v-model:highlighted-value="monthHighlight"
      v-slot="{ view, months }"
      @update:model-value="chooseMonth"
    >
      <MonthPickerInput hidden />
      <UICalendarPeriodHeader
        :view="view"
        choosing-month
        year-first
        :disabled="disabled"
        :min="min"
        :max="max"
        @select-year="year => chooseYear(year, view.month)"
      >
        <template #previous>
          <MonthPickerPreviousYear :aria-label="labels.previousYear"><ChevronLeft aria-hidden="true" /></MonthPickerPreviousYear>
        </template>
        <template #next>
          <MonthPickerNextYear :aria-label="labels.nextYear"><ChevronRight aria-hidden="true" /></MonthPickerNextYear>
        </template>
        <template #grid>
          <MonthPickerGrid v-bind="calendarStyles({ disabled, readonly: false }, { view: 'year' }).grid">
            <MonthPickerCell v-for="month in months.flat()" :key="month.month" :value="month" :aria-label="display.yearMonth(month)">
              {{ display.month(month) }}
            </MonthPickerCell>
          </MonthPickerGrid>
        </template>
      </UICalendarPeriodHeader>
    </MonthPickerRoot>
    <UICalendarPeriodHeader v-show="!periodOpen" :view="highlighted" :week="week">
      <template #previous><slot name="previous" /></template>
      <button
        type="button"
        :data-scope="scope"
        data-part="year-view-trigger"
        class="ui-opening-trigger"
        :aria-label="labels.monthYear"
        :disabled="disabled"
        @click="openPeriod"
      >
        {{ display.yearMonth(highlighted) }} <UIOpeningIcon />
      </button>
      <template #next><slot name="next" /></template>
      <template v-if="$slots.clear" #clear><slot name="clear" /></template>
      <template #grid><slot name="grid" /></template>
    </UICalendarPeriodHeader>
  </div>
</template>
