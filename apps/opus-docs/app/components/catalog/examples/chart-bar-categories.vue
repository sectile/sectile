<script setup lang="ts">
import { ref } from "vue";
import Example from "../sources/chart-bar-categories.vue";

const monthCount = ref(4);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:month-count="monthCount" />
    <template #footer><output>표시 중인 월 {{ monthCount }}개</output></template>
  </PlaygroundExample>
</template>
