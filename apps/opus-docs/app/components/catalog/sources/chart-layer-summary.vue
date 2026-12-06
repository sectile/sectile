<script lang="ts">
const weekdays = ["월", "화", "수", "목", "금"];

function dailyRequests(series: string, counts: number[]) {
  return counts.map((count, index) => ({ id: `${series}-${index}`, day: weekdays[index], count }));
}

export const current = dailyRequests("current", [46, 38, 58, 65, 53]);

export const referenceWeeks = {
  previous: { label: "지난주", data: dailyRequests("reference", [34, 46, 38, 44, 35]) },
  earlier: { label: "지지난주", data: dailyRequests("reference", [52, 57, 49, 35, 63]) },
  oldest: { label: "3주 전", data: dailyRequests("reference", [70, 58, 64, 41, 55]) },
} as const;
</script>

<script setup lang="ts">
import { useChartLayerSelector } from "@connextable/ui";
import { defineComponent, h, resolveComponent } from "vue";

const { reference = referenceWeeks.previous } = defineProps<{
  reference?: (typeof referenceWeeks)[keyof typeof referenceWeeks];
}>();

const ComparisonLegend = defineComponent({
  setup() {
    const label = useChartLayerSelector("reference", layer => layer?.label);
    return () => h("div", { "aria-live": "polite" }, [
      h(resolveComponent("UIChartLegend"), { items: [{ label: "이번 주" }, ...(label.value ? [{ label: label.value }] : [])] }),
    ]);
  },
});
</script>

<template>
  <UIChart :animate="{ update: true }" tooltip="shared" :dom="{ accessibilityLabel: '요일별 문의 건수 비교' }">
    <ComparisonLegend />
    <UIChartCartesian>
      <UIChartXAxis id="day" field="day" scale="categorical" />
      <UIChartYAxis id="count" field="count" scale="linear" :domain="{ kind: 'numeric', minimum: 20, maximum: 80 }" :ticks="4" label="문의 (건)" />
      <UIChartLine id="current" :data="current" x-axis="day" y-axis="count" label="이번 주" />
      <UIChartLine id="reference" :data="reference.data" x-axis="day" y-axis="count" :label="reference.label" />
    </UIChartCartesian>
    <UIChartPlot><UIChartRenderer /></UIChartPlot>
  </UIChart>
</template>
