<script setup lang="ts">
import { createChartData } from '@sectile/opus'
import { computed, watchEffect } from 'vue'

const { step = 0 } = defineProps<{ step?: number }>()
const label = defineModel<string>('label')

// Each trading day's candle comes from 14 trade prices; the same day always gives the same prices.
const ticks = 14
const visible = 6
const date = new Intl.DateTimeFormat('ko-KR', { month: 'long', day: 'numeric', timeZone: 'UTC' })
const price = (tick: number) => Math.round(110 + 12 * Math.sin(tick / 23) + 6 * Math.sin(tick / 7.3) + 3 * Math.sin(tick * 1.1))
// Trading days from Monday, August 17, skipping weekends.
const tradingDate = (day: number) => Date.UTC(2026, 7, 17 + Math.floor(day / 5) * 7 + day % 5)
function candle(day: number) {
  const prices = Array.from({ length: ticks }, (_, tick) => price(day * ticks + tick))
  return { date: tradingDate(day), open: prices[0]!, high: Math.max(...prices), low: Math.min(...prices), close: prices.at(-1)! }
}

// The query covers the latest six trading days. Each close moves the start a day later, so the oldest candle leaves.
const chart = computed(() => createChartData('candlestick', {
  data: Array.from({ length: visible }, (_, offset) => candle(step + offset)),
}))

watchEffect(() => {
  const range = `${date.format(tradingDate(step))}–${date.format(tradingDate(step + visible - 1))}`
  label.value = step === 0 ? `${range} 조회` : `${date.format(tradingDate(step - 1))} 봉 제외, ${range} 조회`
})
</script>

<template>
  <UICandlestickChart v-bind="chart" label="조회 기간의 거래일별 가격"
    :y-axis="{ label: '가격', domain: { kind: 'numeric', minimum: 80, maximum: 140 } }" :animate="{ update: true }" />
</template>
