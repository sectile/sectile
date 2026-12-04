<script setup lang="ts">
import { ref } from "vue";
import Example from "../sources/data-table-selection.vue";

const selected = ref(false);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:selected="selected" />
    <template #footer>
      <output>{{ selected ? '선택된 행이 있습니다.' : '선택된 행이 없습니다.' }}</output>
    </template>
  </PlaygroundExample>
</template>
