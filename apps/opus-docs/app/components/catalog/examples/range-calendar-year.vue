<script setup lang="ts">
import {
  UIRangeCalendar,
  UIRangeCalendarCell,
  UIRangeCalendarContent,
  UIRangeCalendarGrid,
  UIRangeCalendarMonthCell,
  UIRangeCalendarMonthViewTrigger,
  UIRangeCalendarNextMonth,
  UIRangeCalendarNextYear,
  UIRangeCalendarPreviousMonth,
  UIRangeCalendarPreviousYear,
  UIRangeCalendarYearViewTrigger,
  useTemporalDisplay,
} from "@connextable/ui";
const display = useTemporalDisplay();
</script>

<template>
  <UIRangeCalendar :default-highlighted-value="{ year: 2026, month: 8, day: 22 }" default-view="year" v-slot="{ dates, months, view, viewMode }">
    <UIRangeCalendarContent>
      <header v-if="viewMode === 'year'">
        <UIRangeCalendarPreviousYear />
        <strong>{{ display.year(view) }}</strong>
        <UIRangeCalendarNextYear />
      </header>
      <header v-else>
        <UIRangeCalendarPreviousMonth />
        <strong>{{ display.yearMonth(view) }}</strong>
        <UIRangeCalendarNextMonth />
      </header>
      <div role="group" aria-label="달력 보기">
        <UIRangeCalendarMonthViewTrigger>월의 날짜</UIRangeCalendarMonthViewTrigger>
        <UIRangeCalendarYearViewTrigger>연도의 월</UIRangeCalendarYearViewTrigger>
      </div>
      <UIRangeCalendarGrid v-if="viewMode === 'year'" data-view="year">
        <UIRangeCalendarMonthCell v-for="month in months.flat()" :key="month.month" :value="month">
          {{ display.month(month) }}
        </UIRangeCalendarMonthCell>
      </UIRangeCalendarGrid>
      <UIRangeCalendarGrid v-else>
        <UIRangeCalendarCell v-for="day in dates.flat()" :key="`${day.month}-${day.day}`" :value="day">
          {{ display.day(day) }}
        </UIRangeCalendarCell>
      </UIRangeCalendarGrid>
    </UIRangeCalendarContent>
  </UIRangeCalendar>
</template>
