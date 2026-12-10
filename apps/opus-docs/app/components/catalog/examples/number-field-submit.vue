<script setup lang="ts">
import { ref } from "vue";
import Example from "../sources/number-field-submit.vue";

const result = ref("");
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:result="result" />
    <template #footer><output>제출값 <strong>{{ result || "제출 전" }}</strong></output></template>
  </PlaygroundExample>
</template>
