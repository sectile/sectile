<script setup lang="ts">
import Example, { nodeCount } from './sources/virtual-spatial.vue'
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example />
    <template #footer><output>선반 {{ nodeCount.toLocaleString("ko-KR") }}개</output></template>
  </InternalExample>
</template>
