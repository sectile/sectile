<script setup lang="ts">
import LineChartExample from './sources/line-chart.vue'
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <LineChartExample />
  </InternalExample>
</template>
