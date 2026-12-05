<script setup lang="ts">
import { computed, ref } from "vue";
import Example, { aggregateLatency, reductionLabels, reductions, samples } from "../sources/chart-aggregate-heatmap.vue";

const selected = ref<string | null>("mean");
const reduction = computed(() => reductions.find(value => value === selected.value) ?? "mean");
const renderedCells = ref<number>();
const options = reductions.map(value => ({ value, label: reductionLabels[value] }));

const exampleLatencies = samples.filter(sample => sample.region === "싱가포르" && sample.hour === "16시").map(sample => sample.latency);
const result = computed(() => aggregateLatency(exampleLatencies, reduction.value));
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISelect v-model="selected" label="집계 방식" size="sm" variant="outline" :options />
    </template>
    <Example v-model:rendered-cells="renderedCells" :reduction />
    <template #footer>
      <output>
        싱가포르 16시의 {{ reductionLabels[reduction] }} {{ result }}ms (측정 {{ exampleLatencies.length }}건)
        <template v-if="renderedCells !== undefined">. 전체 {{ samples.length }}건을 {{ renderedCells }}개 셀로 집계</template>
      </output>
    </template>
  </PlaygroundExample>
</template>
