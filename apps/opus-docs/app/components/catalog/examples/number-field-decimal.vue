<script setup lang="ts">
import { ref } from "vue";
import Example from "../sources/number-field-decimal.vue";

const value = ref<string | null>("12.5");
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:value="value" />
    <template #footer><output>확정한 숫자 <strong>{{ value ?? "없음" }}</strong></output></template>
  </PlaygroundExample>
</template>
