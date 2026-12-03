<script setup lang="ts">
import { ref } from "vue";

const value = ref<string | null>("2");
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <UINumberField v-model="value" aria-label="온도 편차 (°C)" placeholder="예: -3" />
    <template #footer><output>확정한 편차 <strong>{{ value ?? "없음" }}</strong></output></template>
  </PlaygroundExample>
</template>
