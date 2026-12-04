<script setup lang="ts">
import { computed, ref } from "vue";
import Example, { hourlyRequests } from "../sources/chart-live-bars.vue";

const step = ref(0);
const running = ref(false);

const latest = computed(() => hourlyRequests(step.value).at(-1)!);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UIButton size="sm" variant="outline" @click="running = !running">{{ running ? "일시정지" : "재생" }}</UIButton>
    </template>
    <Example v-model:step="step" :running />
    <template #footer>
      <output aria-live="off">{{ latest.hour }}에 {{ latest.count }}건 집계 중</output>
    </template>
  </PlaygroundExample>
</template>
