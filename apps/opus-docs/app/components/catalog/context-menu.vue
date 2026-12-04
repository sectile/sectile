<script setup lang="ts">
import { ref } from "vue";
import Example from "./sources/context-menu.vue";

const removedIDs = defineModel<readonly number[]>("removedIDs", { default: () => [] });

const status = ref("");
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:removed-i-ds="removedIDs" v-model:status="status" />
    <template #footer>
      <output>{{ status }}</output>
    </template>
  </PlaygroundExample>
</template>
