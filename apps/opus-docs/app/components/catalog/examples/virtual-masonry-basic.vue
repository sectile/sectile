<script setup lang="ts">
import Example, { cardCount } from "../sources/virtual-masonry.vue";
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example />
    <template #footer><output>메모 {{ cardCount.toLocaleString("ko-KR") }}개</output></template>
  </PlaygroundExample>
</template>
