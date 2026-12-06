<script setup lang="ts">
import { createChartData } from "@connextable/ui";
import { computed } from "vue";

const { step = 0 } = defineProps<{ step?: number }>();
const chart = computed(() => createChartData("hierarchy", {
  data: [
    { id: "budget", parentID: null, label: "예산" },
    { id: "operations", parentID: "budget", label: "운영" },
    { id: "product", parentID: "budget", label: "제품" },
    { id: "hosting", parentID: "operations", label: "인프라", weight: 24 },
    { id: "support", parentID: "operations", label: "고객 지원", weight: 23 },
    { id: "design", parentID: "product", label: "설계", weight: 12 },
    { id: "build", parentID: "product", label: "개발", weight: 41 },
    ...(step >= 1 ? [{ id: "security", parentID: "operations", label: "보안 점검", weight: 26 }] : []),
    ...(step >= 2 ? [
      { id: "training", parentID: "budget", label: "교육" },
      { id: "workshop", parentID: "training", label: "워크숍", weight: 28 },
      { id: "onboarding", parentID: "training", label: "온보딩", weight: 18 },
    ] : []),
  ],
}));
</script>

<template>
  <UIHierarchyChart v-bind="chart" label="부문과 세부 항목이 추가되는 예산 트리맵" :animate="{ update: true }" />
</template>
