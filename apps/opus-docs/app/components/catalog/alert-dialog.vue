<script setup lang="ts">
import { ref } from "vue";
import Example from "./sources/alert-dialog.vue";

const count = ref(0);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:count="count" />
    <template #footer><output>확인한 횟수 {{ count }}회</output></template>
  </PlaygroundExample>
</template>
