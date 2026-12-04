<script setup lang="ts">
import { ref } from "vue";
import Example from "../sources/number-field-range.vue";

const value = ref<string | null>("50");
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:value="value" />
    <template #footer><output>확정한 값 <strong>{{ value ?? "없음" }}</strong></output></template>
  </PlaygroundExample>
</template>
