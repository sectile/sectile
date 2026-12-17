<script lang="ts">
export const total = 600

export const cycleLength = 20
</script>

<script setup lang="ts">
import { computed } from 'vue'

// Each step processes more jobs; a new batch starts every `cycleLength` steps.
const { step = 0 } = defineProps<{ step?: number }>()

const states = computed(() => {
  const progress = step % cycleLength
  const failures = 4 + Math.floor(progress / 4)
  const completed = Math.min(total - failures - 2, 120 + progress * 25)
  const processing = Math.min(total - failures - completed - 1, 38 + (progress % 4) * 5)
  return [
    { id: 'completed', label: '완료', count: completed },
    { id: 'processing', label: '처리 중', count: processing },
    { id: 'queued', label: '대기', count: total - completed - failures - processing },
    { id: 'failed', label: '실패', count: failures },
  ]
})

const percent = computed(() => Math.round((states.value[0]?.count ?? 0) / total * 100))

const dom = {
  accessibilityLabel: '배치 작업의 진행 상태별 비중',
  getAccessibleDatumLabel(id: string | number) {
    const state = states.value.find(row => row.id === id)
    return state ? `${state.label} ${state.count}건` : String(id)
  },
}
</script>

<template>
  <UIChart :animate="{ update: true }" :dom="dom">
    <template #default>
      <UIChartLegend :items="states.map(row => ({ label: row.label, value: `${row.count}건` }))" />
      <UIChartRadial>
        <UIChartPie id="jobs" :data="states" value-field="count" label-field="label" :inner-radius="0.64" :outer-radius="0.9" />
      </UIChartRadial>
      <UIChartPlot>
        <UIChartRenderer />
        <UIChartCenter label="완료율" :value="`${percent}%`" />
      </UIChartPlot>
    </template>
  </UIChart>
</template>
