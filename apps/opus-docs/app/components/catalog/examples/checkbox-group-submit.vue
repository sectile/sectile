<script setup lang="ts">
import { ref } from "vue";
import Example from "../sources/checkbox-group-submit.vue";

const result = ref<string[]>([]);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:result="result" />
    <template #footer><output>{{ result.join(", ") }}</output></template>
  </PlaygroundExample>
</template>
