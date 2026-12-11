<script setup lang="ts">
import Example, { itemCount } from '../sources/virtual-grid.vue'
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example />
    <template #footer><output>품목 {{ itemCount.toLocaleString("ko-KR") }}개</output></template>
  </InternalExample>
</template>
