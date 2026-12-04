<script setup lang="ts">
import { ref } from "vue";
import Example from "../sources/time-picker-inline.vue";

const submitted = ref("");
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:submitted="submitted" />
    <template #footer><output>{{ submitted }}</output></template>
  </PlaygroundExample>
</template>
