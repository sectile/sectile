<script setup lang="ts">
import { computed, ref } from "vue";
import Example, { binWidths, histogramBins, responses } from "../sources/chart-histogram.vue";

const selected = ref<string | null>("10");
const binWidth = computed(() => binWidths.find(width => String(width) === selected.value) ?? 10);
const binCount = computed(() => histogramBins(binWidth.value).length);
const options = binWidths.map(width => ({ value: String(width), label: `${width}초 구간` }));
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISelect v-model="selected" label="구간 너비" size="sm" variant="outline" :options />
    </template>
    <Example :bin-width="binWidth" />
    <template #footer>
      <output>응답 {{ responses.length }}건을 {{ binWidth }}초 간격의 {{ binCount }}개 구간으로 집계</output>
    </template>
  </PlaygroundExample>
</template>
