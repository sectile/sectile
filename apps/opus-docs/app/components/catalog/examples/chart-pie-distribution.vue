<script setup lang="ts">
import { computed, ref } from "vue";

const channels = [
  { id: "search", label: "검색" },
  { id: "direct", label: "직접 방문" },
  { id: "external", label: "외부 링크" },
  { id: "referral", label: "추천" },
];
const periods = [
  { name: "4월", counts: [800, 510, 290, 0] },
  { name: "5월", counts: [615, 345, 230, 410] },
  { name: "6월", counts: [540, 300, 290, 470] },
];
const month = ref(0);
const period = computed(() => periods[month.value]!);
const rows = computed(() => channels.map((channel, index) => ({ ...channel, count: period.value.counts[index]! })));
const total = computed(() => rows.value.reduce((sum, row) => sum + row.count, 0));
const count = new Intl.NumberFormat("ko-KR");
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
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <UIChart animate-updates :dom="dom">
      <template #default>
        <UIChartLegend :items="legend" />
        <UIChartRadial>
          <UIChartPie id="channels" :data="rows" value-field="count" label-field="label" />
        </UIChartRadial>
        <UIChartPlot><UIChartRenderer /></UIChartPlot>
        <div class="example-actions example-actions--footer">
          <UIButton size="sm" variant="outline" :disabled="month === 0" @click="month--">이전 달</UIButton>
          <UIButton size="sm" variant="outline" :disabled="month === periods.length - 1" @click="month++">다음 달</UIButton>
        </div>
      </template>
      <template #tooltip="{ id, title, description }">
        <strong>{{ title }}</strong>
        <div class="ui-chart-tooltip__value">
          <span>{{ count.format(rows.find(row => row.id === id)?.count ?? 0) }}건</span>
          <strong>{{ description }}</strong>
        </div>
      </template>
    </UIChart>
    <template #footer>
      <output>{{ period.name }} 방문 {{ count.format(total) }}건</output>
    </template>
  </PlaygroundExample>
</template>

<style scoped src="../example-actions.css" />
