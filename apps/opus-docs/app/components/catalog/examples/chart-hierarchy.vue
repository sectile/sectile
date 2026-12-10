<script setup lang="ts">
import { computed, ref } from "vue";
import Example from "../sources/chart-hierarchy.vue";

const selected = ref<string | null>("treemap");
const layout = computed(() => selected.value === "sunburst" ? "sunburst" : "treemap");
const layouts = [{ value: "treemap", label: "트리맵" }, { value: "sunburst", label: "선버스트" }];
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISelect v-model="selected" label="계층 표시 방식" :options="layouts" size="sm" variant="outline" />
    </template>
    <Example :layout />
  </PlaygroundExample>
</template>
