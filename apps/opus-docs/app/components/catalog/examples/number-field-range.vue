<script setup lang="ts">
import { ref } from "vue";

const value = ref<string | null>("50");
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <UINumberField v-model="value" aria-label="할인율 (%)" min="0" max="100" placeholder="예: 10" />
    <template #footer><output>확정한 값 <strong>{{ value ?? "없음" }}</strong></output></template>
  </PlaygroundExample>
</template>
