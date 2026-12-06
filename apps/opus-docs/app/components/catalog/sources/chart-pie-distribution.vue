<script lang="ts">
export const periods = [
  { name: "4월", counts: [800, 510, 290, 0] },
  { name: "5월", counts: [615, 345, 230, 410] },
  { name: "6월", counts: [540, 300, 290, 470] },
];

export const count = new Intl.NumberFormat("ko-KR");
</script>

<script setup lang="ts">
import { computed } from "vue";

const { month = 0 } = defineProps<{ month?: number }>();

const channels = [
  { id: "search", label: "검색" },
  { id: "direct", label: "직접 방문" },
  { id: "external", label: "외부 링크" },
  { id: "referral", label: "추천" },
];

const period = computed(() => periods[month]!);

const rows = computed(() => channels.map((channel, index) => ({ ...channel, count: period.value.counts[index]! })));

const total = computed(() => rows.value.reduce((sum, row) => sum + row.count, 0));

const share = new Intl.NumberFormat("ko-KR", { style: "percent", maximumFractionDigits: 1 });

const legend = computed(() => rows.value.map(row => ({ label: row.label, value: share.format(row.count / total.value) })));

const dom = {
  accessibilityLabel: "월별 방문 경로 비중",
  getAccessibleDatumLabel(id: string | number) {
    return rows.value.find(row => row.id === id)?.label ?? String(id);
  },
};
</script>

<template>
  <UIChart :animate="{ update: true }" :dom="dom">
    <template #default>
      <UIChartLegend :items="legend" />
      <UIChartRadial>
        <UIChartPie id="channels" :data="rows" value-field="count" label-field="label" />
      </UIChartRadial>
      <UIChartPlot><UIChartRenderer /></UIChartPlot>
    </template>
    <template #tooltip="{ id, title, description }">
      <strong>{{ title }}</strong>
      <div class="ui-chart-tooltip__value">
        <span>{{ count.format(rows.find(row => row.id === id)?.count ?? 0) }}건</span>
        <strong>{{ description }}</strong>
      </div>
    </template>
  </UIChart>
</template>
