<script setup lang="ts">
import { ref } from "vue";
import Example from "../sources/data-grid-edit.vue";

const message = ref("");
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:message="message" />
    <template #footer>
      <output aria-live="polite">{{ message }}</output>
    </template>
  </PlaygroundExample>
</template>
