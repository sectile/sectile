<script setup lang="ts">
import { ChevronLeft, ChevronRight } from '@lucide/vue'
import { useTemporalDisplay } from '@sectile/opus'

import { ref } from 'vue'
const range = ref({
  start: { year: 2026, month: 8, day: 22 },
  end: { year: 2026, month: 8, day: 25 },
})
const unavailableDates = new Set(['2026-08-27', '2026-08-29'])
const unavailable = (value: { year: number; month: number; day: number }) =>
  unavailableDates.has(
    [value.year, String(value.month).padStart(2, '0'), String(value.day).padStart(2, '0')].join('-'),
  )

const display = useTemporalDisplay()
</script>

<template>
  <UIDateRangeField picker v-model="range" :unavailable="unavailable" v-slot="{ value, dates, months, view, viewMode }">
    <UIDateRangeFieldAnchor>
      <UIDateRangeFieldStartInput hidden />
      <UIDateRangeFieldEndInput hidden />
      <UIDateRangeFieldValue :value="value" />
      <UIDateRangeFieldTrigger label="날짜 범위 선택 열기" />
    </UIDateRangeFieldAnchor>
    <UIDateRangeFieldContent>
      <header class="calendar-header">
        <div>
          <UIDateRangeFieldPreviousWeek v-if="viewMode === 'week'" aria-label="이전 주"><ChevronLeft aria-hidden="true" /></UIDateRangeFieldPreviousWeek>
          <UIDateRangeFieldPreviousMonth v-else-if="viewMode === 'month'" aria-label="이전 달"><ChevronLeft aria-hidden="true" /></UIDateRangeFieldPreviousMonth>
          <UIDateRangeFieldPreviousYear v-else aria-label="이전 연도"><ChevronLeft aria-hidden="true" /></UIDateRangeFieldPreviousYear>
          <strong>{{ viewMode === 'year' ? display.year(view) : display.yearMonth(view) }}</strong>
          <UIDateRangeFieldNextWeek v-if="viewMode === 'week'" aria-label="다음 주"><ChevronRight aria-hidden="true" /></UIDateRangeFieldNextWeek>
          <UIDateRangeFieldNextMonth v-else-if="viewMode === 'month'" aria-label="다음 달"><ChevronRight aria-hidden="true" /></UIDateRangeFieldNextMonth>
          <UIDateRangeFieldNextYear v-else aria-label="다음 연도"><ChevronRight aria-hidden="true" /></UIDateRangeFieldNextYear>
        </div>
        <div>
          <UIDateRangeFieldWeekViewTrigger>주</UIDateRangeFieldWeekViewTrigger>
          <UIDateRangeFieldMonthViewTrigger>월</UIDateRangeFieldMonthViewTrigger>
          <UIDateRangeFieldYearViewTrigger>연도</UIDateRangeFieldYearViewTrigger>
        </div>
      </header>

      <UIDateRangeFieldGrid v-if="viewMode !== 'year'" :data-view="viewMode">
        <div v-for="(week, index) in dates" :key="index" role="row">
          <UIDateRangeFieldCell v-for="day in week" :key="[day.year, day.month, day.day].join('-')" :value="day">
            {{ display.day(day) }}
          </UIDateRangeFieldCell>
        </div>
      </UIDateRangeFieldGrid>
      <UIDateRangeFieldGrid v-else data-view="year">
        <div v-for="(row, index) in months" :key="index" role="row">
          <UIDateRangeFieldMonthCell v-for="month in row" :key="[month.year, month.month].join('-')" :value="month">
            {{ display.month(month) }}
          </UIDateRangeFieldMonthCell>
        </div>
      </UIDateRangeFieldGrid>
    </UIDateRangeFieldContent>
  </UIDateRangeField>
</template>

<style scoped>
.calendar-header {
  display: grid;
  gap: var(--opus-space-sm);
}
</style>
