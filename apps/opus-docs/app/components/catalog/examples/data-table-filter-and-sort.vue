<script setup lang="ts">
import { ref } from "vue";
import Example from "../sources/data-table-filter-and-sort.vue";

const rowCount = ref<number>();
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:row-count="rowCount" />
    <template #footer>
      <output aria-live="polite"><template v-if="rowCount !== undefined">
        표시 중인 요청 {{ rowCount }}건
      </template></output>
    </template>
  </PlaygroundExample>
</template>
