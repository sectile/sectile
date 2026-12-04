<script setup lang="ts">
import { ref } from "vue";
import Example, { number } from "../sources/data-grid-spreadsheet.vue";

const total = ref(1200);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:total="total" />
    <template #footer><output aria-live="polite">월 예산 합계 {{ number.format(total) }}천 원</output></template>
  </PlaygroundExample>
</template>
