<script setup lang="ts">
import { ChevronLeft, ChevronRight } from '@lucide/vue'
import { useTemporalDisplay } from '@sectile/opus'
import { ref } from 'vue'

const range = ref({ start: { year: 2026, month: 8, day: 22 }, end: { year: 2026, month: 8, day: 25 } })
const portal = ref(false)
const display = useTemporalDisplay()
</script>

<template>
  <div class="opus-field">
    <UISwitch v-model="portal" label="포털 사용" />
    <div class="portal-boundary">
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
    </div>
  </div>
</template>

<style scoped>
.portal-boundary {
  clip-path: inset(0 round var(--opus-control-radius));
  padding: var(--opus-space-md);
  padding-block-end: calc(var(--opus-space-md) + 3rem);
  border: 1px dashed var(--opus-color-border);
  border-radius: var(--opus-control-radius);
}
</style>
