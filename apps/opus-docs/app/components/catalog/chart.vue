<script setup lang="ts">
import ChartExample, { series } from "./sources/chart.vue";
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <ChartExample :data-example-line-chart="JSON.stringify(series)" />
  </PlaygroundExample>
</template>
