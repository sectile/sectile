<script setup lang="ts">
import { ref } from "vue";
import Example from "../sources/virtual-grid-selection.vue";

const selected = ref(12);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:selected="selected" />
    <template #footer>
      <output aria-live="polite">선택한 상자 {{ selected }}번</output>
    </template>
  </PlaygroundExample>
</template>
