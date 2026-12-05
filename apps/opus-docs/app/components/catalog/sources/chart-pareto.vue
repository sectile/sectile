<script lang="ts">
const incidents = [
  { reason: "타임아웃", count: 183 },
  { reason: "외부 서비스", count: 118 },
  { reason: "인증", count: 74 },
  { reason: "용량 제한", count: 46 },
  { reason: "입력 검증", count: 31 },
  { reason: "기타", count: 18 },
];

export const total = incidents.reduce((sum, row) => sum + row.count, 0);

let cumulative = 0;

export const trend = incidents.map(row => {
  cumulative += row.count;
  return { ...row, id: `trend-${row.reason}`, percent: 100 * cumulative / total };
});

export const number = new Intl.NumberFormat("ko-KR", { maximumFractionDigits: 1 });
</script>

<script setup lang="ts">
const share = incidents.map(row => ({ ...row, id: `share-${row.reason}`, percent: 100 * row.count / total }));

const labels = new Map([...share, ...trend].map(row => [row.id, row]));

const dom = {
  accessibilityLabel: "원인별 장애 비중과 누적 비중",
  getAccessibleDatumLabel(id: string | number) {
    const row = labels.get(String(id));
    if (!row) return String(id);
    const series = String(id).startsWith("trend-") ? "누적 비중" : "개별 비중";
    return `${row.reason} ${series} ${number.format(row.percent)}%`;
  },
};
</script>

<template>
  <UIChart tooltip="shared" :dom="dom" :format-tick="(value, axis) => axis.id === 'percent' ? `${value}%` : undefined">
    <template #default>
      <UIChartLegend :items="[{ label: '개별 비중' }, { label: '누적 비중' }]" />
      <UIChartCartesian>
        <UIChartXAxis id="reason" scale="categorical" field="reason" :ticks="incidents.length" />
        <UIChartYAxis id="percent" scale="linear" field="percent" :ticks="6" :domain="{ kind: 'numeric', minimum: 0, maximum: 100 }" />
        <UIChartBar id="share" :data="share" label="개별 비중" x-axis="reason" y-axis="percent" />
        <UIChartLine id="cumulative" :data="trend" label="누적 비중" x-axis="reason" y-axis="percent" />
      </UIChartCartesian>
      <UIChartPlot><UIChartRenderer /></UIChartPlot>
    </template>
    <template #tooltip="{ id, title, items, series, value }">
      <strong class="ui-chart-tooltip__title">{{ title }} {{ labels.get(String(id))?.count }}건</strong>
      <div v-for="item in items ?? [{ series, value, colorIndex: null }]" :key="item.series" class="ui-chart-tooltip__value">
        <span class="ui-chart-tooltip__series">
          <span v-if="item.colorIndex !== null" class="ui-chart-legend__swatch" aria-hidden="true"
            :style="{ backgroundColor: `var(--ui-chart-series-${item.colorIndex + 1})` }" />
          {{ item.series }}
        </span>
        <strong>{{ typeof item.value === "number" ? number.format(item.value) : item.value }}%</strong>
      </div>
    </template>
  </UIChart>
</template>
