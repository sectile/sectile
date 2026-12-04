<script setup lang="ts">
import { ref } from "vue";
import Example, { decisions } from "../sources/confirm-provider-decision.vue";

type Decision = keyof typeof decisions;

const result = ref<Decision>();
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:result="result" />
    <template #footer><output>{{ result ? decisions[result].result : '검토 대기' }}</output></template>
  </PlaygroundExample>
</template>
