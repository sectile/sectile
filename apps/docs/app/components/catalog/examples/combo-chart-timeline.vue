<script setup lang="ts">
import { createChartData } from '@sectile/opus'
import { computed, watchEffect } from 'vue'

const { step = 0 } = defineProps<{ step?: number }>()
const label = defineModel<string>('label')

// 9시부터 한 시간마다 집계합니다. 문서 앱은 시각을 한국 시간으로 표시하므로 상태 문구도 같은 시간대로 맞춥니다.
const start = Date.UTC(2026, 7, 12, 0)
const clock = new Intl.DateTimeFormat('ko-KR', { month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Seoul' })
const features = ['검색', '결제', '알림']
const capacity = [165, 140, 115]

// 낮에는 부하가 오르고 밤에는 내려갑니다. 부하가 높을수록 오류율이 가파르게 오릅니다.
const chart = computed(() => {
  const hour = (9 + step) % 24
  const load = 0.3 + 0.7 * Math.max(0, Math.sin(Math.PI * (hour - 7) / 15))
  return createChartData('combo', {
    data: features.map((x, id) => {
      const requests = Math.round(capacity[id]! * load * (1 + 0.15 * Math.sin(step * 1.3 + id * 2)))
      const errors = 0.2 + 1.8 * (requests / 200) ** 2 + 0.2 * (1 + Math.sin(step * 0.9 + id * 1.7))
      return { id, x, requests, errors: Math.round(errors * 10) / 10 }
    }),
    series: [{ field: 'requests', kind: 'bar', label: '처리량' }, { field: 'errors', kind: 'line', axis: 'secondary', label: '오류율' }],
  })
})

watchEffect(() => {
  const worst = chart.value.data.reduce((top, row) => row.errors > top.errors ? row : top)
  label.value = `${clock.format(start + step * 3_600_000)} 집계, 오류율 최고 ${worst.x} ${worst.errors}%`
})
</script>

<template>
  <UIComboChart v-bind="chart" label="기능별 처리량과 오류율"
    :y="{ label: '처리량', unit: '건', domain: { kind: 'numeric', minimum: 0, maximum: 200 } }"
    :secondary-y="{ label: '오류율', unit: '%', domain: { kind: 'numeric', minimum: 0, maximum: 3 } }" :animate="{ update: true }" />
</template>
