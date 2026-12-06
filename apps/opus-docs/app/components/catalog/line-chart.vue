<script setup lang="ts">
import LineChartExample from "./sources/line-chart.vue";
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <LineChartExample />
  </PlaygroundExample>
</template>
