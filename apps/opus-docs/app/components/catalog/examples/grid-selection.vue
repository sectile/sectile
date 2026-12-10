<script setup lang="ts">
import { ref } from "vue";
import Example from "../sources/grid-selection.vue";

const selected = ref<string | null>(null);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:selected="selected" />
    <template #footer>
      <output>{{ selected ?? "선택 없음" }}</output>
    </template>
  </PlaygroundExample>
</template>
