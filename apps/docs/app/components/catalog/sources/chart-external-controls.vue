<script setup lang="ts">
import { defineComponentHandlers } from '@sectile/opus'

const day = 86_400_000

const observations = [28, 34, 42, 37, 57, 63, 53, 45, 49, 34, 41, 55].map((count, index) => ({
  id: index + 1,
  date: Date.UTC(2026, 0, 5 + index * 7),
  count,
}))

const visibleDates = defineModel<{ minimum: number; maximum: number }>('visibleDates')

const chartHandlers = defineComponentHandlers('Chart', {
  'update:view'(view) {
    const range = view?.axes.find(axis => axis.axisID === 'date')?.visible
    if (range?.kind === 'continuous') visibleDates.value = range
  },
})
</script>

<template>
  <UIChart :animate="{ update: true }" :dom="{ accessibilityLabel: '주간 작업량' }" v-bind="chartHandlers">
    <UIChartCartesian>
      <UIChartXAxis id="date" field="date" scale="temporal" label="집계일 (UTC)" :ticks="6">
        <UIChartAxisView :minimum-span="14 * day" />
      </UIChartXAxis>
      <UIChartYAxis id="count" field="count" scale="linear" label="작업 수" />
      <UIChartLine id="weekly" :data="observations" x-axis="date" y-axis="count" label="완료한 작업" />
      <UIChartExternalViewControls />
    </UIChartCartesian>
    <UIChartPlot><UIChartRenderer /></UIChartPlot>
    <UIChartViewControls axis="date">
      <UIChartZoomControl direction="in" label="확대">확대</UIChartZoomControl>
      <UIChartPanControl direction="forward" :step="1" label="다음 구간">다음 구간</UIChartPanControl>
      <UIChartResetView label="초기화">초기화</UIChartResetView>
    </UIChartViewControls>
  </UIChart>
</template>
