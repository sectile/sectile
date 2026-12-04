<script setup lang="ts">
import { ref, shallowRef } from "vue";
import Example, { type Observation } from "../sources/chart-live-scatter.vue";

const observation = shallowRef<Observation>();
const running = ref(false);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UIButton size="sm" variant="outline" @click="running = !running">{{ running ? "일시정지" : "재생" }}</UIButton>
    </template>
    <Example v-model:observation="observation" :running />
    <template #footer>
      <output v-if="observation" aria-live="off">
        관측 #{{ observation.phase + 1 }} ({{ observation.points }}점), X축 0–{{ observation.maximumLoad }}건, Y축 0–{{ observation.maximumLatency }}ms
      </output>
    </template>
  </PlaygroundExample>
</template>
