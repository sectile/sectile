<script setup lang="ts">
import {
  UIDateRangePickerValue,
  UIMonthRangePicker,
  UIMonthRangePickerAnchor,
  UIMonthRangePickerCell,
  UIMonthRangePickerContent,
  UIMonthRangePickerPortal,
  UIMonthRangePickerEndInput,
  UIMonthRangePickerGrid,
  UIMonthRangePickerNextYear,
  UIMonthRangePickerPreviousYear,
  UIMonthRangePickerStartInput,
  UIMonthRangePickerTrigger,
  useTemporalDisplay,
} from "@connextable/ui";

import { ref } from "vue";
const reportingPeriod = ref({
  start: { year: 2026, month: 4, day: 1 },
  end: { year: 2026, month: 9, day: 1 },
})

const display = useTemporalDisplay();
</script>

<template>
  <UIMonthRangePicker v-model="reportingPeriod" v-slot="{ value, months, view }">
    <UIMonthRangePickerAnchor>
      <UIMonthRangePickerStartInput hidden />
      <UIMonthRangePickerEndInput hidden />
      <UIDateRangePickerValue :value="value" granularity="month" start-placeholder="시작 월" end-placeholder="종료 월" />
      <UIMonthRangePickerTrigger label="월 범위 선택 열기" />
    </UIMonthRangePickerAnchor>
    <UIMonthRangePickerPortal>
      <UIMonthRangePickerContent>
        <UIMonthRangePickerPreviousYear />
        <strong>{{ display.year(view) }}</strong>
        <UIMonthRangePickerNextYear />
        <UIMonthRangePickerGrid>
          <UIMonthRangePickerCell v-for="month in months.flat()" :key="month.year + '-' + month.month" :value="month">
            {{ display.month(month) }}
          </UIMonthRangePickerCell>
        </UIMonthRangePickerGrid>
      </UIMonthRangePickerContent>
    </UIMonthRangePickerPortal>
  </UIMonthRangePicker>
</template>
