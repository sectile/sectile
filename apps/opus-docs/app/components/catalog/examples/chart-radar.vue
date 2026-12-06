<script setup lang="ts">
import { createChartComponents, createChartRadarController } from "@connextable/ui";
import { onScopeDispose } from "vue";

const radar = createChartRadarController<string>({
  domain: { minimum: 0, maximum: 100 },
  spokes: [
    { id: "speed", label: "속도" },
    { id: "accuracy", label: "정확성" },
    { id: "stability", label: "안정성" },
    { id: "usability", label: "사용성" },
  ],
  series: [{ id: "service", label: "서비스 평가", fill: true, values: [
    { id: "score-speed", spokeID: "speed", value: 73 },
    { id: "score-accuracy", spokeID: "accuracy", value: 92 },
    { id: "score-stability", spokeID: "stability", value: 80 },
    { id: "score-usability", spokeID: "usability", value: 65 },
  ] }],
});
const Chart = createChartComponents(radar.controller);
const getDatum = (id: string | number) => radar.getDatum(String(id));
const dom = { accessibilityLabel: "서비스의 지표별 평가 점수", getAccessibleDatumLabel: (id: string | number) => getDatum(id)?.label ?? String(id) };
onScopeDispose(() => radar.controller.dispose());
</script>

<template>
  <Chart.Provider>
    <Chart.Root :dom>
      <UIChartPlot><UIChartRenderer /></UIChartPlot>
      <template #tooltip="{ id }">
        <template v-if="id !== null"><strong>{{ getDatum(id)?.spokeLabel }}</strong> {{ getDatum(id)?.value }}점</template>
      </template>
    </Chart.Root>
  </Chart.Provider>
</template>
