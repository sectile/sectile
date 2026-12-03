<script setup lang="ts">
import { ref } from "vue";

const value = ref<string | null>("12.5");
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <UINumberField v-model="value" aria-label="부품 길이" unit="cm" placeholder="예: 12.75" clearable />
    <template #footer><output>확정한 숫자 <strong>{{ value ?? "없음" }}</strong></output></template>
  </PlaygroundExample>
</template>
