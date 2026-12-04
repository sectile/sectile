<script setup lang="ts">
import { useChartAxisSelector } from "@connextable/ui";
import { computed, defineComponent, h } from "vue";

const logarithmic = defineModel<boolean>("logarithmic", { default: false });

const hours = ["08시", "09시", "10시", "11시", "12시", "13시", "14시", "15시"];

const series = [
  { id: "search", label: "상품 검색", counts: [6200, 12800, 24900, 54300, 85300, 61100, 37400, 28600] },
  { id: "checkout", label: "결제 요청", counts: [45, 72, 130, 440, 870, 640, 370, 190] },
  { id: "refund", label: "환불 요청", counts: [12, 16, 25, 72, 116, 95, 40, 34] },
].map(({ id, label, counts }) => ({
  id, label,
  data: counts.map((count, index) => ({ id: `${id}-${index}`, hour: hours[index]!, count })),
}));

const scale = computed(() => logarithmic.value ? "logarithmic" : "linear");

const domain = computed(() => ({ kind: "numeric" as const, minimum: logarithmic.value ? 10 : 0, maximum: 100_000 }));

const number = new Intl.NumberFormat("ko-KR");

const labels = new Map(series.flatMap(layer => layer.data.map(row => [
  row.id, `${row.hour} ${layer.label} ${number.format(row.count)}건`,
] as const)));

const dom = {
  accessibilityLabel: "서비스별 요청 수의 선형 및 로그 축 비교",
  getAccessibleDatumLabel(id: string | number) {
    return labels.get(String(id)) ?? String(id);
  },
};

const AxisSummary = defineComponent({
  setup() {
    const axis = useChartAxisSelector("requests", value => value);
    return () => {
      const current = axis.value;
      if (current?.domain.kind !== "numeric") return null;
      const range = `${number.format(current.domain.minimum)}–${number.format(current.domain.maximum)}건`;
      return h("output", `${current.scale === "logarithmic" ? "로그" : "선형"} Y축 (${range})`);
    };
  },
});
</script>

<template>
  <UIChart animate-updates tooltip="shared" :dom="dom">
    <UIChartLegend :items="series" />
    <UIChartCartesian>
      <UIChartXAxis id="hour" scale="categorical" field="hour" :ticks="hours.length" />
      <UIChartYAxis id="requests" :scale="scale" field="count" :domain="domain" :ticks="5" label="요청 수" unit="건" />
      <UIChartLine v-for="layer in series" :id="layer.id" :key="layer.id" :data="layer.data" :label="layer.label" x-axis="hour" y-axis="requests" />
    </UIChartCartesian>
    <UIChartPlot><UIChartRenderer /></UIChartPlot>
    <div class="example-actions example-actions--footer">
      <AxisSummary />
    </div>
  </UIChart>
</template>

<style scoped>
.example-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: var(--ui-space-sm);
}

.example-actions--footer {
  min-block-size: var(--ui-control-height-small);
  padding-block-start: var(--ui-space-sm);
  border-block-start: 1px solid var(--ui-color-divider);
}

:where(table, [role="table"], [role="grid"], [role="treegrid"], [data-ui-tabular-scroll]) + .example-actions--footer {
  margin-block-start: var(--ui-space-sm);
}

.example-actions--footer > output {
  flex: 1 1 12rem;
  min-inline-size: 0;
  margin: 0;
  padding: 0;
  border: 0;
  color: var(--ui-color-text-muted);
  font-size: var(--ui-font-size-body-sm);
  font-variant-numeric: tabular-nums;
}
</style>
