<script setup lang="ts">
import Example from '../sources/data-tree-grid-grouping.vue'
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example />
  </InternalExample>
</template>
