<script setup lang="ts">
import BarChartExample from './sources/bar-chart.vue'
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <BarChartExample />
  </InternalExample>
</template>
