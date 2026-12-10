<script setup lang="ts">
import { ref } from "vue";
import Example from "../sources/data-table-live-ranking.vue";

const updateCount = ref(0);
const running = ref(false);
const updateRequest = ref(0);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UIButton size="sm" variant="outline" @click="running = !running">{{ running ? "일시정지" : "재생" }}</UIButton>
      <UIButton size="sm" variant="outline" @click="updateRequest++">한 번 갱신</UIButton>
    </template>
    <Example v-model:update-count="updateCount" :running :update-request="updateRequest" />
    <template #footer><output>가상 집계 {{ updateCount }}회 갱신</output></template>
  </PlaygroundExample>
</template>
