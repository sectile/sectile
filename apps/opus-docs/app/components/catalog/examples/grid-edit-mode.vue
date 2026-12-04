<script setup lang="ts">
import { ref } from "vue";
import Example from "../sources/grid-edit-mode.vue";

const feedback = ref("");
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:feedback="feedback" />
    <template #footer><output>{{ feedback }}</output></template>
  </PlaygroundExample>
</template>
