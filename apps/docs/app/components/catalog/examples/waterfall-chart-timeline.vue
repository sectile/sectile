<script setup lang="ts">
import { createChartData } from '@sectile/opus'
import { computed, watchEffect } from 'vue'

const { step = 0 } = defineProps<{ step?: number }>()
const label = defineModel<string>('label')

const opening = 40
const categories = ['판매 수입', '공급 대금', '환불', '추가 정산']
// 2026년 8월 10일(월)부터 영업일마다 마감하고 주말은 건너뜁니다.
const date = new Intl.DateTimeFormat('ko-KR', { month: 'long', day: 'numeric', weekday: 'short', timeZone: 'Asia/Seoul' })
const closedAt = computed(() => Date.UTC(2026, 7, 10 + Math.floor(step / 5) * 7 + step % 5, 3))

// 같은 항목이라도 날마다 수입과 지출 규모가 달라집니다. 같은 날은 언제나 같은 값을 냅니다.
const deltas = computed(() => [
  Math.round(50 + 15 * Math.sin(step * 0.9) + 5 * Math.sin(step * 2.3)),
  -Math.round(30 + 15 * Math.sin(step * 1.3 + 1) + 5 * Math.sin(step * 0.7)),
  -Math.round(10 + 6 * Math.sin(step * 1.7)),
  Math.round(5 + 18 * Math.sin(step * 0.6 + 2) + 4 * Math.sin(step * 2.9)),
])
const chart = computed(() => createChartData('waterfall', {
  data: [...categories.map((category, id) => ({ id, category, delta: deltas.value[id]! })), { id: 4, category: '마감 잔액', role: 'total' as const }],
}))

watchEffect(() => {
  const closing = deltas.value.reduce((sum, delta) => sum + delta, opening)
  label.value = `${date.format(closedAt.value)} 마감, 잔액 ${closing}백만 원`
})
</script>

<template>
  <UIWaterfallChart v-bind="chart" label="평일 현금 잔액의 증감" :opening-value="opening"
    :value-axis="{ label: '잔액', unit: '백만 원', domain: { kind: 'numeric', minimum: -25, maximum: 125 } }" :animate="{ update: true }" />
</template>
