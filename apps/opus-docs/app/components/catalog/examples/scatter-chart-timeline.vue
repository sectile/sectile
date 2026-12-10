<script setup lang="ts">
import { createChartData } from "@connextable/ui";
import { computed } from "vue";

const { step = 0 } = defineProps<{ step?: number }>();
const services = ["검색", "결제", "주문", "알림"];
const snapshots = [
  [[64, 99.7, 800], [112, 99.5, 420], [85, 99.8, 630], [72, 99.3, 250]],
  [[174, 98.3, 1530], [88, 99.6, 820], [123, 99.1, 1070], [62, 99.4, 420]],
  [[87, 99.7, 910], [184, 98.2, 1410], [157, 98.7, 1200], [120, 99.1, 570]],
  [[108, 99.3, 1060], [107, 99.4, 640], [73, 99.8, 840], [176, 98.4, 1280]],
  [[65, 99.8, 630], [92, 99.7, 510], [82, 99.6, 760], [59, 99.7, 410]],
] as const;
const chart = computed(() => createChartData("scatter", {
  data: snapshots[step]!.map(([x, y, requests], index) => ({ id: services[index]!, x, y, requests })),
  x: { label: "응답 시간", unit: "ms", domain: { kind: "numeric", minimum: 40, maximum: 200 } },
  y: { label: "가용성", unit: "%", domain: { kind: "numeric", minimum: 98, maximum: 100 } },
  size: { field: "requests", maximumRadius: 22, domainMaximum: 1600 },
}));
</script>

<template>
  <UIScatterChart v-bind="chart" label="시간대별 서비스 상태" :animate="{ update: true }">
    <template #tooltip="{ id, x, y, info }"><strong>{{ id }}</strong><span>{{ x }}ms / {{ y }}% / {{ info?.size }}건</span></template>
  </UIScatterChart>
</template>
