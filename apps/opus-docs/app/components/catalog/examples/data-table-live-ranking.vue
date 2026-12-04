<script setup lang="ts">
import { ref } from "vue";
import Example from "../sources/data-table-live-ranking.vue";

const updateCount = ref(0);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:update-count="updateCount" />
    <template #footer><output>가상 집계 {{ updateCount }}회 갱신</output></template>
  </PlaygroundExample>
</template>
