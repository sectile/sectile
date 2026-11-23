<script setup lang="ts">
import { UIDateRangePicker, UIDateRangePickerAnchor, UIDateRangePickerStartInput, UIDateRangePickerEndInput, UIDateRangePickerTrigger, UIDateRangePickerPortal, UIDateRangePickerContent, UIDateRangePickerPreviousMonth, UIDateRangePickerNextMonth, UIDateRangePickerGrid, UIDateRangePickerCell, UIDateRangePickerValue, useTemporalDisplay } from "@connextable/ui";
import { ref } from "vue";

const range = ref({ start: { year: 2026, month: 8, day: 22 }, end: { year: 2026, month: 8, day: 25 } });
const display = useTemporalDisplay();
</script>

<template>
  <UIDateRangePicker v-model="range"  v-slot="{ value, dates, view }">
    <UIDateRangePickerAnchor>
      <UIDateRangePickerStartInput hidden />
      <UIDateRangePickerEndInput hidden />
      <UIDateRangePickerValue :value="value" />
      <UIDateRangePickerTrigger label="기간 선택 창 열기" />
    </UIDateRangePickerAnchor>
    <UIDateRangePickerPortal>
      <UIDateRangePickerContent>
        <header>
          <UIDateRangePickerPreviousMonth />
          <strong>{{ display.yearMonth(view) }}</strong>
          <UIDateRangePickerNextMonth />
        </header>
        <UIDateRangePickerGrid>
          <UIDateRangePickerCell v-for="day in dates.flat()" :key="[day.year, day.month, day.day].join('-')" :value="day">
            {{ display.day(day) }}
          </UIDateRangePickerCell>
        </UIDateRangePickerGrid>
      </UIDateRangePickerContent>
    </UIDateRangePickerPortal>
  </UIDateRangePicker>
</template>
