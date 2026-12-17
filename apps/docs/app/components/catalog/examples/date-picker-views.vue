<script setup lang="ts">
import { ChevronLeft, ChevronRight } from '@lucide/vue'
import { useTemporalDisplay } from '@sectile/opus'

import { ref } from 'vue'
const date = ref({ year: 2026, month: 8, day: 22 })

const display = useTemporalDisplay()
</script>

<template>
  <UIDateField picker v-model="date" v-slot="{ dates, months, view, viewMode }">
    <UIDateFieldAnchor>
      <UIDateFieldInput />
      <UIDateFieldTrigger label="날짜 선택 열기" />
    </UIDateFieldAnchor>
    <UIDateFieldContent>
      <header class="calendar-header">
        <div>
          <UIDateFieldPreviousWeek v-if="viewMode === 'week'" aria-label="이전 주"><ChevronLeft aria-hidden="true" /></UIDateFieldPreviousWeek>
          <UIDateFieldPreviousMonth v-else-if="viewMode === 'month'" aria-label="이전 달"><ChevronLeft aria-hidden="true" /></UIDateFieldPreviousMonth>
          <UIDateFieldPreviousYear v-else aria-label="이전 연도"><ChevronLeft aria-hidden="true" /></UIDateFieldPreviousYear>
          <strong>{{ viewMode === 'year' ? display.year(view) : display.yearMonth(view) }}</strong>
          <UIDateFieldNextWeek v-if="viewMode === 'week'" aria-label="다음 주"><ChevronRight aria-hidden="true" /></UIDateFieldNextWeek>
          <UIDateFieldNextMonth v-else-if="viewMode === 'month'" aria-label="다음 달"><ChevronRight aria-hidden="true" /></UIDateFieldNextMonth>
          <UIDateFieldNextYear v-else aria-label="다음 연도"><ChevronRight aria-hidden="true" /></UIDateFieldNextYear>
        </div>
        <div>
          <UIDateFieldWeekViewTrigger>주</UIDateFieldWeekViewTrigger>
          <UIDateFieldMonthViewTrigger>월</UIDateFieldMonthViewTrigger>
          <UIDateFieldYearViewTrigger>연도</UIDateFieldYearViewTrigger>
        </div>
      </header>

      <UIDateFieldGrid v-if="viewMode !== 'year'" :data-view="viewMode">
        <div v-for="(week, index) in dates" :key="index" role="row">
          <UIDateFieldCell v-for="day in week" :key="[day.year, day.month, day.day].join('-')" :value="day">
            {{ display.day(day) }}
          </UIDateFieldCell>
        </div>
      </UIDateFieldGrid>
      <UIDateFieldGrid v-else data-view="year">
        <div v-for="(row, index) in months" :key="index" role="row">
          <UIDateFieldMonthCell v-for="month in row" :key="[month.year, month.month].join('-')" :value="month">
            {{ display.month(month) }}
          </UIDateFieldMonthCell>
        </div>
      </UIDateFieldGrid>
    </UIDateFieldContent>
  </UIDateField>
</template>

<style scoped>
.calendar-header {
  display: grid;
  gap: var(--opus-space-sm);
}
</style>
