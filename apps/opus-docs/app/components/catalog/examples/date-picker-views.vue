<script setup lang="ts">
import {
  UIDatePicker,
  UIDatePickerAnchor,
  UIDatePickerCell,
  UIDatePickerContent,
  UIDatePickerGrid,
  UIDatePickerInput,
  UIDatePickerMonthCell,
  UIDatePickerMonthViewTrigger,
  UIDatePickerNextMonth,
  UIDatePickerNextWeek,
  UIDatePickerNextYear,
  UIDatePickerPreviousMonth,
  UIDatePickerPreviousWeek,
  UIDatePickerPreviousYear,
  UIDatePickerTrigger,
  UIDatePickerWeekViewTrigger,
  UIDatePickerYearViewTrigger,
  useTemporalDisplay,
} from "@connextable/ui";

import { ref } from "vue";
const date = ref({ year: 2026, month: 8, day: 22 })

const display = useTemporalDisplay();
</script>

<template>
  <UIDatePicker v-model="date" v-slot="{ dates, months, view, viewMode }">
    <UIDatePickerAnchor>
      <UIDatePickerInput />
      <UIDatePickerTrigger label="날짜 선택 열기" />
    </UIDatePickerAnchor>
    <UIDatePickerContent>
      <div>
        <div>
          <UIDatePickerPreviousWeek v-if="viewMode === 'week'" />
          <UIDatePickerPreviousMonth v-else-if="viewMode === 'month'" />
          <UIDatePickerPreviousYear v-else />
          <strong>{{ viewMode === 'year' ? display.year(view) : display.yearMonth(view) }}</strong>
          <UIDatePickerNextWeek v-if="viewMode === 'week'" />
          <UIDatePickerNextMonth v-else-if="viewMode === 'month'" />
          <UIDatePickerNextYear v-else />
        </div>
        <div>
          <UIDatePickerWeekViewTrigger>주</UIDatePickerWeekViewTrigger>
          <UIDatePickerMonthViewTrigger>월</UIDatePickerMonthViewTrigger>
          <UIDatePickerYearViewTrigger>연도</UIDatePickerYearViewTrigger>
        </div>
      </div>

      <UIDatePickerGrid v-if="viewMode !== 'year'" :data-view="viewMode">
        <UIDatePickerCell
          v-for="day in dates.flat()"
          :key="[day.year, day.month, day.day].join('-')"
          :value="day"
        >
          {{ display.day(day) }}
        </UIDatePickerCell>
      </UIDatePickerGrid>
      <UIDatePickerGrid v-else data-view="year">
        <UIDatePickerMonthCell
          v-for="month in months.flat()"
          :key="[month.year, month.month].join('-')"
          :value="month"
        >
          {{ display.month(month) }}
        </UIDatePickerMonthCell>
      </UIDatePickerGrid>
    </UIDatePickerContent>
  </UIDatePicker>
</template>
