<script setup lang="ts">
import { ref } from "vue";
import Example from "./sources/command-palette.vue";

const draft = ref("");
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:draft="draft" />
    <template #footer><output aria-label="답변 초안">{{ draft }}</output></template>
  </PlaygroundExample>
</template>
