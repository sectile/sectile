<script lang="ts">
const day = 86_400_000

const visibleCandles = 20

export const tradesPerCandle = 4

// Step 0 starts with 19 closed days and two trades of the current day; every step adds one trade.
const initialTrades = (visibleCandles - 1) * tradesPerCandle + 2

// The same trade index always gives the same price.
function tradePrice(index: number) {
  return Math.round(118 + 12 * Math.sin(index / 37) + 6 * Math.sin(index / 9.3) + 3 * Math.sin(index * 1.7))
}

/** Trades in the latest candle, from 1 to `tradesPerCandle`. */
export function tradesToday(step: number) {
  return (initialTrades + step - 1) % tradesPerCandle + 1
}

export function candlesAt(step: number) {
  const trades = initialTrades + step
  const last = Math.ceil(trades / tradesPerCandle) - 1
  const first = Math.max(0, last - visibleCandles + 1)
  return Array.from({ length: last - first + 1 }, (_, offset) => {
    const candle = first + offset
    const count = Math.min(tradesPerCandle, trades - candle * tradesPerCandle)
    const prices = Array.from({ length: count }, (_, index) => tradePrice(candle * tradesPerCandle + index))
    return {
      date: Date.UTC(2026, 6, candle + 1),
      open: prices[0]!,
      high: Math.max(...prices),
      low: Math.min(...prices),
      close: prices.at(-1)!,
    }
  })
}

export const format = new Intl.DateTimeFormat('ko-KR', { month: 'long', day: 'numeric', timeZone: 'UTC' })
</script>

<script setup lang="ts">
import { computed } from 'vue'

const { step = 0 } = defineProps<{ step?: number }>()

const prices = computed(() => candlesAt(step))

const recentWindow = { kind: 'duration', milliseconds: 12 * day } as const

const timeDomain = computed(() => ({
  kind: 'temporal' as const,
  minimum: prices.value[0]!.date - day / 2,
  maximum: prices.value.at(-1)!.date + day / 2,
}))

const priceDomain = computed(() => ({
  kind: 'numeric' as const,
  minimum: Math.floor((Math.min(...prices.value.map(candle => candle.low)) - 2) / 5) * 5,
  maximum: Math.ceil((Math.max(...prices.value.map(candle => candle.high)) + 2) / 5) * 5,
}))

const fields = ['open', 'high', 'low', 'close'] as const

const labels = { open: '시가', high: '고가', low: '저가', close: '종가' } as const

const priceLabels = computed(() => new Map<string, string>(prices.value.map(price => [
  String(price.date),
  `${format.format(price.date)} ${fields.map(field => `${labels[field]} ${price[field]}`).join(', ')}`,
] as const)))

const legend = [
  { label: '상승', color: 'var(--opus-chart-rise)' },
  { label: '하락', color: 'var(--opus-chart-fall)' },
]

function accessiblePriceLabel(id: string | number) {
  return priceLabels.value.get(String(id)) ?? String(id)
}
</script>

<template>
  <UIChart :animate="{ update: true }" :dom="{
    accessibilityLabel: '가상 종목 일봉',
    getAccessibleDatumLabel: accessiblePriceLabel,
  }">
    <template #default>
      <UIChartLegend :items="legend" />
      <UIChartCartesian>
        <UIChartXAxis id="date" field="date" scale="temporal" :ticks="6" :domain="timeDomain">
          <UIChartAxisView :trailing="recentWindow" :minimum-span="4 * day" update="follow-end" />
        </UIChartXAxis>
        <UIChartYAxis id="price" scale="linear" :domain="priceDomain" :ticks="6" label="가격" />
        <UIChartCandlestick id="prices" label="가격" :data="prices" :get-id="price => String(price.date)" x-axis="date" y-axis="price" />
        <UIChartExternalViewControls />
      </UIChartCartesian>
      <UIChartPlot><UIChartRenderer /></UIChartPlot>
      <UIChartViewControls axis="date">
        <UIChartZoomControl direction="in" label="확대">확대</UIChartZoomControl>
        <UIChartZoomControl direction="out" label="축소">축소</UIChartZoomControl>
        <UIChartResetView to="latest" label="최근 12일로 이동">최근 12일로 이동</UIChartResetView>
      </UIChartViewControls>
    </template>
  </UIChart>
</template>
