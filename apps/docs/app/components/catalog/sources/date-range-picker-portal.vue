<script setup lang="ts">
import { ChevronLeft, ChevronRight } from '@lucide/vue'
import { useTemporalDisplay } from '@sectile/opus'
import { ref } from 'vue'

const { portal = true } = defineProps<{ portal?: boolean }>()

const range = ref({ start: { year: 2026, month: 8, day: 22 }, end: { year: 2026, month: 8, day: 25 } })
const display = useTemporalDisplay()
</script>

<template>
  <UIDateRangeField picker v-model="range" v-slot="{ value, dates, view }">
    <UIDateRangeFieldAnchor>
      <UIDateRangeFieldStartInput hidden />
      <UIDateRangeFieldEndInput hidden />
      <UIDateRangeFieldValue :value="value" />
      <UIDateRangeFieldTrigger label="기간 선택 창 열기" />
    </UIDateRangeFieldAnchor>
    <UIDateRangeFieldPortal :disabled="!portal">
      <UIDateRangeFieldContent>
        <header>
          <UIDateRangeFieldPreviousMonth aria-label="이전 달"><ChevronLeft aria-hidden="true" /></UIDateRangeFieldPreviousMonth>
          <strong>{{ display.yearMonth(view) }}</strong>
          <UIDateRangeFieldNextMonth aria-label="다음 달"><ChevronRight aria-hidden="true" /></UIDateRangeFieldNextMonth>
        </header>
        <UIDateRangeFieldGrid>
          <div v-for="(week, index) in dates" :key="index" role="row">
            <UIDateRangeFieldCell v-for="day in week" :key="[day.year, day.month, day.day].join('-')" :value="day">
              {{ display.day(day) }}
            </UIDateRangeFieldCell>
          </div>
        </UIDateRangeFieldGrid>
      </UIDateRangeFieldContent>
    </UIDateRangeFieldPortal>
  </UIDateRangeField>
</template>
