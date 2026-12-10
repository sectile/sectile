<script setup lang="ts">
import { ref } from "vue";
import Example, { total, number } from "../sources/data-table-virtual.vue";

const rowCount = ref(0);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:row-count="rowCount" />
    <template #footer>
      <output>총 {{ number.format(total) }}건 중 {{ rowCount }}행 렌더링</output>
    </template>
  </PlaygroundExample>
</template>
