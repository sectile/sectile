<script setup lang="ts">
import { createChartData } from "@connextable/ui";
import { computed } from "vue";

const { step = 0 } = defineProps<{ step?: number }>();
const chart = computed(() => createChartData("hierarchy", {
  data: [
    { id: "budget", parentID: null, label: "예산" },
    { id: "operations", parentID: "budget", label: "운영" },
    { id: "research", parentID: "budget", label: "연구" },
    { id: "support", parentID: "operations", label: "고객 지원", weight: 21 },
    { id: "infrastructure", parentID: "operations", label: "인프라", weight: 32 },
    { id: "survey", parentID: "research", label: "조사", weight: 13 },
    { id: "prototype", parentID: "research", label: "시제품", weight: 27 },
    ...(step === 0 ? [{ id: "office", parentID: "operations", label: "시설", weight: 29 }] : []),
    ...(step < 2 ? [
      { id: "projects", parentID: "budget", label: "단기 사업" },
      { id: "pop-up", parentID: "projects", label: "팝업", weight: 15 },
      { id: "festival", parentID: "projects", label: "행사", weight: 22 },
    ] : []),
  ],
}));
</script>

<template>
  <UIHierarchyChart v-bind="chart" label="제외 항목이 반영된 예산 선버스트" layout="sunburst" :animate="{ update: true }" />
</template>
