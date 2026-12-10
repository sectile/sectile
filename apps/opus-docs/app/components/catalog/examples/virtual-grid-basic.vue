<script setup lang="ts">
import Example, { itemCount } from "../sources/virtual-grid.vue";
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example />
    <template #footer><output>품목 {{ itemCount.toLocaleString("ko-KR") }}개</output></template>
  </PlaygroundExample>
</template>
