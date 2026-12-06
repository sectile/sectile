<script setup lang="ts">
import { createChartComponents, createChartFlowController } from "@connextable/ui";
import { onScopeDispose } from "vue";

const flow = createChartFlowController<string>({
  stages: [
    { id: "source", nodes: [{ id: "search", label: "검색" }, { id: "referral", label: "추천" }] },
    { id: "result", nodes: [{ id: "join", label: "가입" }, { id: "leave", label: "이탈" }] },
  ],
  links: [
    { id: "search-join", source: "search", target: "join", weight: 60, label: "검색 후 가입" },
    { id: "search-leave", source: "search", target: "leave", weight: 35, label: "검색 후 이탈" },
    { id: "referral-join", source: "referral", target: "join", weight: 45, label: "추천 후 가입" },
    { id: "referral-leave", source: "referral", target: "leave", weight: 22, label: "추천 후 이탈" },
  ],
});
const Chart = createChartComponents(flow.controller);
const getDatum = (id: string | number) => flow.getDatum(String(id));
const dom = { accessibilityLabel: "방문 경로별 가입 흐름", getAccessibleDatumLabel: (id: string | number) => getDatum(id)?.label ?? String(id) };
onScopeDispose(() => flow.controller.dispose());
</script>

<template>
  <Chart.Provider>
    <Chart.Root :dom>
      <UIChartPlot><UIChartRenderer /></UIChartPlot>
      <template #tooltip="{ id, label }"><strong>{{ label }}</strong> {{ id === null ? '' : getDatum(id)?.weight }}명</template>
    </Chart.Root>
  </Chart.Provider>
</template>
