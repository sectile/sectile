<script setup lang="ts">
import type { ChartViewState } from '@sectile/chart/contract'
import type { ChartSelection } from '@sectile/chart/interaction'
import { ref } from 'vue'
import {
  ChartAxisView,
  ChartBand,
  ChartBar,
  ChartBoxPlot,
  ChartCandlestick,
  ChartCartesian,
  ChartDonut,
  ChartGridLines,
  ChartHeatmap,
  ChartInterval,
  ChartLegend,
  ChartLine,
  ChartNavigation,
  ChartPanControl,
  ChartPie,
  ChartPlot,
  ChartRadial,
  ChartRenderer,
  ChartResetView,
  ChartRoot,
  ChartScatter,
  ChartSurface,
  ChartTicks,
  ChartViewControls,
  ChartWaterfall,
  ChartXAxis,
  ChartYAxis,
  ChartZoomControl,
} from '@sectile/vue/chart'

type ID = number | 'month' | 'revenue' | 'sales' | 'forecast' | 'accounts' | 'density' | 'region-share' | 'channel-share'

const sales = [
  { id: 1, month: new Date('2026-01-01T00:00:00Z'), revenue: 120 },
  { id: 2, month: Date.parse('2026-02-01T00:00:00Z'), revenue: 148 },
] as const
const forecast = sales.map((datum) => ({ ...datum, id: datum.id + 10, revenue: datum.revenue * 1.08 }))
const forecastRange = forecast.map((datum) => ({ ...datum, id: datum.id + 1000, lower: datum.revenue - 10, upper: datum.revenue + 10 }))
const accounts = sales.map((datum) => ({ ...datum, id: datum.id + 20 }))
const accountMonths = accounts.map((datum, index) => ({ id: datum.id, month: `Month ${index + 1}`, revenue: datum.revenue }))
const groupedMonths = accountMonths.map((datum) => ({ ...datum, id: datum.id + 100 }))
const deployments = [{ id: 'canary', start: new Date(0), end: 3_600_000, lane: 'Deployment' }]
const balances = [{ id: 'change', month: 'Month 1', role: 'change', delta: -15 }, { id: 'total', month: 'Month 2', role: 'total' }] as const
const summaries = [{ id: 'summary', month: 'Month 1', summary: [0, 2, 3, 6, 8] }] as const
const candles = sales.map((datum) => ({ id: datum.id + 3000, month: datum.month, open: 100, high: 160, low: 90, last: datum.revenue }))
const density = sales.map((datum) => ({ ...datum, id: datum.id + 30, value: datum.revenue }))
const shares = [
  { id: 101, label: 'Enterprise', value: 72 },
  { id: 102, label: 'SMB', value: 28 },
] as const
const channelShares = shares.map((datum) => ({ ...datum, id: datum.id + 100 }))
const selection = ref<ChartSelection<ID>>({ type: 'points', ids: [] })
const view = ref<ChartViewState<ID> | null>(null)
</script>

<template>
  <ChartRoot v-slot="{ pointerNavigation }" v-model="selection" v-model:view="view" :dom="{ overlay: { axes: 'renderer', grid: 'dom' } }">
    <ChartCartesian>
      <ChartXAxis id="month" scale="temporal" field="month" label="Month">
        <ChartTicks />
        <ChartAxisView :trailing="{ kind: 'duration', milliseconds: 600_000 }" update="follow-end" />
        <ChartViewControls>
          <ChartPanControl direction="backward">Earlier</ChartPanControl>
          <ChartPanControl direction="forward">Later</ChartPanControl>
          <ChartZoomControl direction="in">Zoom in</ChartZoomControl>
          <ChartZoomControl direction="out">Zoom out</ChartZoomControl>
          <ChartResetView to="latest">Latest</ChartResetView>
        </ChartViewControls>
      </ChartXAxis>
      <ChartYAxis id="revenue" field="revenue" label="Revenue" unit="USD" />
      <ChartYAxis id="rate" side="right" label="Conversion" unit="percent" />
      <ChartGridLines />
      <ChartBand id="forecast-range" :data="forecastRange" x-axis="month" y-axis="revenue" :get-lower="row => row.lower" />
      <ChartLine id="sales" :data="sales" x-axis="month" y-axis="revenue" label="Actual" />
      <ChartLine id="conversion" :data="accountMonths" x-axis="month" y-axis="rate" missing="break" interpolation="step-after" :get-x="() => 1_000" :get-y="row => row.revenue > 130 ? row.revenue / 2 : null" />
      <ChartScatter id="forecast" :data="forecast" x-axis="month" y-axis="revenue" projection="density" />
      <ChartScatter id="sized" :data="forecast.map(row => ({ ...row, id: row.id + 2000 }))" x-axis="month" y-axis="revenue" :size="{ getValue: row => row.revenue, maximumRadius: 20 }" />
      <ChartHeatmap id="density" :data="density" x-axis="month" y-axis="revenue" />
      <ChartCandlestick id="prices" :data="candles" x-axis="month" y-axis="revenue" :get-close="row => row.last" :body="{ maximum: 10 }" />
      <ChartNavigation :axes="['month']" drag="pan" wheel="zoom" keyboard />
    </ChartCartesian>
    <ChartLegend v-show="pointerNavigation === null" />
    <ChartPlot><ChartRenderer /></ChartPlot>
  </ChartRoot>

  <ChartRoot>
    <ChartCartesian>
      <ChartXAxis id="date" scale="temporal" />
      <ChartYAxis id="lane" scale="categorical" />
      <ChartInterval id="deployments" :data="deployments" x-axis="date" y-axis="lane" :get-start="row => row.start" />
    </ChartCartesian>
    <ChartPlot><ChartSurface class="surface" /></ChartPlot>
  </ChartRoot>
  <ChartRoot>
    <ChartRadial>
      <ChartPie id="region-share" :data="shares" />
      <ChartDonut id="channel-share" :data="channelShares" :inner-radius="0.6" />
    </ChartRadial>
    <ChartLegend />
    <ChartPlot><ChartRenderer /></ChartPlot>
  </ChartRoot>

  <ChartRoot>
    <ChartCartesian>
      <ChartXAxis id="account-month" scale="categorical" field="month" />
      <ChartYAxis id="revenue" field="revenue" />
      <ChartBar id="accounts" :data="accountMonths" x-axis="account-month" y-axis="revenue" :placement="{ stack: 'total' }" />
      <ChartBar id="grouped-accounts" :data="groupedMonths" x-axis="account-month" y-axis="revenue" placement="grouped" />
      <ChartWaterfall id="balances" :data="balances" x-axis="account-month" y-axis="revenue" :opening-value="100" />
      <ChartBoxPlot id="distribution" :data="summaries" x-axis="account-month" y-axis="revenue" :get-summary="row => row.summary" />
    </ChartCartesian>
    <ChartPlot><ChartRenderer /></ChartPlot>
  </ChartRoot>
</template>
