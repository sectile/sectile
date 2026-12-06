<script lang="ts">
export const candles = [
  [6, 100, 104, 98, 103], [7, 103, 107, 101, 105], [8, 105, 106, 100, 101], [9, 101, 107, 100, 106], [10, 106, 110, 104, 109],
  [13, 109, 112, 104, 105], [14, 105, 108, 103, 107], [15, 107, 115, 106, 114], [16, 114, 116, 112, 113], [17, 113, 120, 111, 118],
].map(([day, open, high, low, close]) => ({
  date: Date.UTC(2026, 6, day!),
  open: open!,
  high: high!,
  low: low!,
  close: close!,
}));

const fields = ["open", "high", "low", "close"] as const;
const layers = { open: "open", high: "high", low: "low", close: "close" } as const;
const labels = { open: "시가", high: "고가", low: "저가", close: "종가" };
const format = new Intl.DateTimeFormat("ko-KR", { month: "numeric", day: "numeric", timeZone: "UTC" });
const candlesByDate = new Map(candles.map(candle => [candle.date, candle]));
const accessibleLabels = new Map<string, string>(candles.flatMap(candle => fields.map(field => [
  `${field}-${candle.date}`, `${format.format(candle.date)} ${labels[field]} ${candle[field]}`,
] as const)));
</script>

<script setup lang="ts">
import { computed } from "vue";

const { days = 10 } = defineProps<{ days?: 5 | 10 }>();
const shown = computed(() => candles.slice(-days));
const halfDay = 43_200_000;
const timeDomain = computed(() => ({
  kind: "temporal" as const,
  minimum: shown.value[0]!.date - halfDay,
  maximum: shown.value.at(-1)!.date + halfDay,
}));
const dom = {
  accessibilityLabel: "가상 종목의 거래일별 가격",
  getAccessibleDatumLabel: (id: string | number) => accessibleLabels.get(String(id)) ?? String(id),
};
</script>

<template>
  <UIChart :animate="{ update: true }" tooltip="shared" :candlesticks="layers" :dom>
    <template #default>
      <UIChartLegend :items="[{ label: '상승', color: 'var(--ui-chart-rise)' }, { label: '하락', color: 'var(--ui-chart-fall)' }]" />
      <UIChartCartesian>
        <UIChartXAxis id="date" field="date" scale="temporal" :domain="timeDomain" :ticks="5" />
        <UIChartYAxis id="price" scale="linear" label="가격" :ticks="5" />
        <UIChartScatter v-for="field in fields" :key="field" :id="field" :data="shown" :label="labels[field]"
          :get-id="row => `${field}-${row.date}`" :get-y="row => row[field]" x-axis="date" y-axis="price" />
      </UIChartCartesian>
      <UIChartPlot><UIChartRenderer /></UIChartPlot>
    </template>
    <template #tooltip="{ x }">
      <template v-if="typeof x === 'number' && candlesByDate.has(x)">
        <strong>{{ format.format(x) }}</strong>
        <div v-for="field in fields" :key="field" class="ui-chart-tooltip__value">
          <span>{{ labels[field] }}</span>
          <strong>{{ candlesByDate.get(x)?.[field] }}</strong>
        </div>
      </template>
    </template>
  </UIChart>
</template>
