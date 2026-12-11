<script setup lang="ts">
import { createChartData } from '@sectile/opus'
import { computed, watchEffect } from 'vue'

const { step = 0 } = defineProps<{ step?: number }>()
const label = defineModel<string>('label')

// 09:00부터 15:30까지 30분마다 체결가를 받습니다. 같은 체결 차수는 언제나 같은 가격을 냅니다.
const ticks = 14
const visible = 5
const date = new Intl.DateTimeFormat('ko-KR', { month: 'long', day: 'numeric', timeZone: 'UTC' })
const price = (tick: number) => Math.round(108 + 12 * Math.sin(tick / 23) + 6 * Math.sin(tick / 7.3) + 3 * Math.sin(tick * 1.1))
// 8월 10일 월요일부터 주말을 건너뛴 거래일입니다.
const tradingDate = (day: number) => Date.UTC(2026, 7, 10 + Math.floor(day / 5) * 7 + day % 5)
function candle(day: number, count: number) {
  const prices = Array.from({ length: count }, (_, tick) => price(day * ticks + tick))
  return { date: tradingDate(day), open: prices[0]!, high: Math.max(...prices), low: Math.min(...prices), close: prices.at(-1)! }
}

const today = computed(() => 4 + Math.floor(step / ticks))
const tick = computed(() => step % ticks)
// 마감된 봉은 그대로 두고 오늘 봉의 고가, 저가, 종가만 체결가에 따라 갱신합니다. 장이 끝나면 다음 거래일 봉이 열립니다.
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
