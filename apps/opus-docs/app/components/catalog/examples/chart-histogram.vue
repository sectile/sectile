<script setup lang="ts">
import { computed, ref } from "vue";
import Example, { binWidths } from "../sources/chart-histogram.vue";

const selected = ref<string | null>("10");
const binWidth = computed(() => binWidths.find(width => String(width) === selected.value) ?? 10);
const options = binWidths.map(width => ({ value: String(width), label: `${width}초 구간` }));
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISelect v-model="selected" label="구간 너비" size="sm" variant="outline" :options />
    </template>
    <Example :bin-width="binWidth" />
  </PlaygroundExample>
</template>
