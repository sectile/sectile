<script setup lang="ts">
import { ref } from "vue";
import Example, { recordCount } from "../sources/virtual-list-filter.vue";

const matchCount = ref(recordCount);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:match-count="matchCount" />
    <template #footer>
      <output aria-live="polite">검색 결과 {{ matchCount }}개</output>
    </template>
  </PlaygroundExample>
</template>
