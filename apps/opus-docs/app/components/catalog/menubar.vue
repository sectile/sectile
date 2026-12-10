<script setup lang="ts">
import { ref } from "vue";
import Example from "./sources/menubar.vue";

const savedTitle = ref("팀 주간 회의");
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:saved-title="savedTitle" />
    <template #footer>
      <output>저장한 초안 {{ savedTitle }}</output>
    </template>
  </PlaygroundExample>
</template>
