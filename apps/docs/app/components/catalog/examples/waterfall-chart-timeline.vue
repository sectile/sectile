<script setup lang="ts">
import { createChartData } from '@sectile/opus'
import { computed, watchEffect } from 'vue'

const { step = 0 } = defineProps<{ step?: number }>()
const label = defineModel<string>('label')

// Amounts are in units of 10,000 won.
const opening = 4000
const categories = ['판매 수입', '공급 대금', '환불', '추가 정산']
const amount = new Intl.NumberFormat('ko-KR')
// Books close every business day from Monday, August 10, 2026, skipping weekends.
const date = new Intl.DateTimeFormat('ko-KR', { month: 'long', day: 'numeric', weekday: 'short', timeZone: 'Asia/Seoul' })
const closedAt = computed(() => Date.UTC(2026, 7, 10 + Math.floor(step / 5) * 7 + step % 5, 3))

// Income and spending vary by day for the same item; the same day always gives the same values.
const deltas = computed(() => [
  Math.round(50 + 15 * Math.sin(step * 0.9) + 5 * Math.sin(step * 2.3)),
  -Math.round(30 + 15 * Math.sin(step * 1.3 + 1) + 5 * Math.sin(step * 0.7)),
  -Math.round(10 + 6 * Math.sin(step * 1.7)),
  Math.round(5 + 18 * Math.sin(step * 0.6 + 2) + 4 * Math.sin(step * 2.9)),
].map(millions => millions * 100))
const chart = computed(() => createChartData('waterfall', {
  data: [...categories.map((category, id) => ({ id, category, delta: deltas.value[id]! })), { id: 4, category: '마감 잔액', role: 'total' as const }],
}))

watchEffect(() => {
  const closing = deltas.value.reduce((sum, delta) => sum + delta, opening)
  label.value = `${date.format(closedAt.value)} 마감, 잔액 ${amount.format(closing)}만 원`
})
</script>

<template>
  <UIWaterfallChart v-bind="chart" label="평일 현금 잔액의 증감" :opening-value="opening"
    :value-axis="{ label: '잔액', unit: '만 원', domain: { kind: 'numeric', minimum: -2500, maximum: 12500 } }" :animate="{ update: true }" />
</template>
