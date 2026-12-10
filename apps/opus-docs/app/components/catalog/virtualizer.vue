<script setup lang="ts">
import Example, { count } from "./sources/virtualizer.vue";
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example />
    <template #footer><output>{{ count }}행 × {{ count }}열</output></template>
  </PlaygroundExample>
</template>
