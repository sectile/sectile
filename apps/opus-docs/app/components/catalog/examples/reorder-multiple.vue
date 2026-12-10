<script setup lang="ts">
import { ref } from "vue";
import Example from "../sources/reorder-multiple.vue";

const selected = ref<readonly string[]>([]);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:selected="selected" />
    <template #footer>
      <output>선택한 섹션 {{ selected.length }}개</output>
    </template>
  </PlaygroundExample>
</template>
