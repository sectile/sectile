<script setup lang="ts">
import BarChartExample from "./sources/bar-chart.vue";
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <BarChartExample />
  </PlaygroundExample>
</template>
