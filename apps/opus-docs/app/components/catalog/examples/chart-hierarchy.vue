<script setup lang="ts">
import { createChartComponents, createChartHierarchyController } from "@connextable/ui";
import { onScopeDispose, ref } from "vue";

const nodes = [
  { id: "budget", parentID: null, label: "예산" },
  { id: "operations", parentID: "budget", label: "운영" },
  { id: "development", parentID: "budget", label: "개발" },
  { id: "hosting", parentID: "operations", label: "호스팅", weight: 35 },
  { id: "support", parentID: "operations", label: "고객 지원", weight: 25 },
  { id: "product", parentID: "development", label: "제품", weight: 30 },
  { id: "research", parentID: "development", label: "연구", weight: 10 },
];
const layout = ref<"treemap" | "sunburst">("treemap");
const hierarchy = createChartHierarchyController({ nodes });
const Chart = createChartComponents(hierarchy.controller);
const getDatum = (id: string | number) => hierarchy.getDatum(String(id));
const dom = { accessibilityLabel: "부문별 예산 비중", getAccessibleDatumLabel: (id: string | number) => getDatum(id)?.label ?? String(id) };

function changeLayout() {
  const next = layout.value === "treemap" ? "sunburst" : "treemap";
  if (hierarchy.replace({ nodes, layout: next }).ok) layout.value = next;
}

onScopeDispose(() => hierarchy.controller.dispose());
</script>

<template>
  <Chart.Provider>
    <Chart.Root :dom>
      <template #default>
        <UIButton variant="outline" size="sm" @click="changeLayout">{{ layout === 'treemap' ? '선버스트 보기' : '트리맵 보기' }}</UIButton>
        <UIChartPlot><UIChartRenderer /></UIChartPlot>
      </template>
      <template #tooltip="{ id, label }"><strong>{{ label }}</strong> {{ id === null ? '' : getDatum(id)?.weight }}</template>
    </Chart.Root>
  </Chart.Provider>
</template>
