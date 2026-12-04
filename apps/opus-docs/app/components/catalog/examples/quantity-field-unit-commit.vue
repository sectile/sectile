<script setup lang="ts">
import { ref } from "vue";
import Example from "../sources/quantity-field-unit-commit.vue";

const value = ref<{ value: string; unit: string } | null>({ value: "1.25", unit: "metre" });
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:value="value" />
    <template #footer><output>확정한 길이 <strong>{{ value ? `${value.value} m` : "없음" }}</strong></output></template>
  </PlaygroundExample>
</template>
