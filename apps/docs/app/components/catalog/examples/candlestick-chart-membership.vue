<script setup lang="ts">
import { createChartData } from '@sectile/opus'
import { computed, watchEffect } from 'vue'

const { step = 0 } = defineProps<{ step?: number }>()
const label = defineModel<string>('label')

// Each trading day's candle comes from 14 trade prices; the same day always gives the same prices.
const ticks = 14
const visible = 10
const date = new Intl.DateTimeFormat('ko-KR', { month: 'long', day: 'numeric', timeZone: 'UTC' })
const price = (tick: number) => Math.round(112 + 12 * Math.sin(tick / 23) + 6 * Math.sin(tick / 7.3) + 3 * Math.sin(tick * 1.1))
// Trading days from Monday, August 10, skipping weekends.
const tradingDate = (day: number) => Date.UTC(2026, 7, 10 + Math.floor(day / 5) * 7 + day % 5)
function candle(day: number) {
  const prices = Array.from({ length: ticks }, (_, tick) => price(day * ticks + tick))
  return { date: tradingDate(day), open: prices[0]!, high: Math.max(...prices), low: Math.min(...prices), close: prices.at(-1)! }
}

const last = computed(() => 2 + step)
const first = computed(() => Math.max(0, last.value - visible + 1))
const chart = computed(() => createChartData('candlestick', {
  // A closed day's candle joins on the right; past ten trading days, the oldest candle leaves.
  data: Array.from({ length: last.value - first.value + 1 }, (_, offset) => candle(first.value + offset)),
}))

watchEffect(() => {
  label.value = `${date.format(tradingDate(last.value))} 마감 봉 추가, 최근 ${last.value - first.value + 1}거래일 표시`
})
</script>

<template>
  <UICandlestickChart v-bind="chart" label="표시 기간의 마감 가격"
    :y-axis="{ label: '가격', domain: { kind: 'numeric', minimum: 90, maximum: 135 } }" :animate="{ update: true }" />
</template>
