<script setup lang="ts">
import ChartExample from "./sources/chart.vue";
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <ChartExample />
  </PlaygroundExample>
</template>
