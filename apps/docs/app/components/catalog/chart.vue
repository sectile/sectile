<script setup lang="ts">
import ChartExample from './sources/chart.vue'
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <ChartExample />
  </InternalExample>
</template>
