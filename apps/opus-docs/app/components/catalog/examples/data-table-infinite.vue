<script setup lang="ts">
import { ref } from "vue";
import Example, { total, type TableStatus } from "../sources/data-table-infinite.vue";

const status = ref<TableStatus>("idle");
const rowCount = ref(0);


</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:status="status" v-model:row-count="rowCount" />
    <template #footer>
        <output aria-live="polite">
          {{ rowCount }} / {{ total }}건
          {{ status === 'loading' ? '(불러오는 중)' : status === 'error' ? '(요청 실패)' : rowCount === total ? '(끝)' : '' }}
        </output>
      </template>
  </PlaygroundExample>
</template>
