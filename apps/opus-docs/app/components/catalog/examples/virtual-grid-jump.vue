<script setup lang="ts">
import { ref } from "vue";
import Example from "../sources/virtual-grid-jump.vue";

const firstVisible = ref<string | number>();
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:first-visible="firstVisible" />
    <template #footer>
      <output>화면 첫 항목 {{ firstVisible ?? "준비 중" }}</output>
    </template>
  </PlaygroundExample>
</template>
