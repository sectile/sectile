<script setup lang="ts">
import { ref } from "vue";
import Example from "./SpinnerAsyncExampleDemo.vue";
import source from "./SpinnerAsyncExampleDemo.vue?example-code&raw";

const refreshed = ref(false);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }" :source="source">
    <Example v-model:refreshed="refreshed" />
    <template #footer><output>{{ refreshed ? "목록을 갱신했습니다." : "" }}</output></template>
  </PlaygroundExample>
</template>
