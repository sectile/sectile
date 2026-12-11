<script setup lang="ts">
import { createChartData } from '@sectile/opus'
import { computed, watchEffect } from 'vue'

const { step = 0 } = defineProps<{ step?: number }>()
const label = defineModel<string>('label')

// 하루 14번의 체결가로 거래일의 봉을 만듭니다. 같은 거래일은 언제나 같은 가격을 냅니다.
const ticks = 14
const visible = 6
const date = new Intl.DateTimeFormat('ko-KR', { month: 'long', day: 'numeric', timeZone: 'UTC' })
const price = (tick: number) => Math.round(110 + 12 * Math.sin(tick / 23) + 6 * Math.sin(tick / 7.3) + 3 * Math.sin(tick * 1.1))
// 8월 17일 월요일부터 주말을 건너뛴 거래일입니다.
const tradingDate = (day: number) => Date.UTC(2026, 7, 17 + Math.floor(day / 5) * 7 + day % 5)
function candle(day: number) {
  const prices = Array.from({ length: ticks }, (_, tick) => price(day * ticks + tick))
  return { date: tradingDate(day), open: prices[0]!, high: Math.max(...prices), low: Math.min(...prices), close: prices.at(-1)! }
}

// 조회 기간은 최근 6거래일입니다. 새 거래일이 마감될 때마다 조회 시작일이 하루 밀려 가장 오래된 봉이 빠집니다.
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
