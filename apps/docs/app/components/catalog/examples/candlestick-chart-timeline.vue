<script setup lang="ts">
import { createChartData } from '@sectile/opus'
import { computed, watchEffect } from 'vue'

const { step = 0 } = defineProps<{ step?: number }>()
const label = defineModel<string>('label')

// A trade price arrives every 30 minutes from 09:00 to 15:30; the same trade index always gives the same price.
const ticks = 14
const visible = 5
const date = new Intl.DateTimeFormat('ko-KR', { month: 'long', day: 'numeric', timeZone: 'UTC' })
const price = (tick: number) => Math.round(108 + 12 * Math.sin(tick / 23) + 6 * Math.sin(tick / 7.3) + 3 * Math.sin(tick * 1.1))
// Trading days from Monday, August 10, skipping weekends.
const tradingDate = (day: number) => Date.UTC(2026, 7, 10 + Math.floor(day / 5) * 7 + day % 5)
function candle(day: number, count: number) {
  const prices = Array.from({ length: count }, (_, tick) => price(day * ticks + tick))
  return { date: tradingDate(day), open: prices[0]!, high: Math.max(...prices), low: Math.min(...prices), close: prices.at(-1)! }
}

const today = computed(() => 4 + Math.floor(step / ticks))
const tick = computed(() => step % ticks)
// Closed candles stay as they are; only today's high, low and close follow the trades. After the close, the next day's candle opens.
const chart = computed(() => createChartData('candlestick', {
  data: Array.from({ length: visible }, (_, offset) => {
    const day = today.value - visible + 1 + offset
    return candle(day, day === today.value ? tick.value + 1 : ticks)
  }),
}))

watchEffect(() => {
  const day = date.format(tradingDate(today.value))
  const { close } = chart.value.data.at(-1)!
  const time = `${String(9 + Math.floor(tick.value / 2)).padStart(2, '0')}:${tick.value % 2 ? '30' : '00'}`
  label.value = tick.value === ticks - 1 ? `${day} 종가 확정 ${close}` : `${day} ${time} 현재가 ${close}`
})
</script>

<template>
  <UICandlestickChart v-bind="chart" label="장중 거래 가격" :y-axis="{ label: '가격', domain: { kind: 'numeric', minimum: 80, maximum: 135 } }"
    :animate="{ update: true }" />
</template>
