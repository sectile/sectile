<script setup lang="ts">
import { ref } from "vue";
import Example, { total, cycleLength } from "../sources/chart-live-donut.vue";

const step = ref(0);
const running = ref(false);

function reset() {
  running.value = false;
  step.value = 0;
}
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UIButton size="sm" variant="outline" :disabled="step === 0 && !running" @click="reset">초기화</UIButton>
      <UIButton size="sm" variant="outline" :disabled="running" @click="step++">한 단계 진행</UIButton>
      <UIButton size="sm" variant="outline" @click="running = !running">{{ running ? "일시정지" : "재생" }}</UIButton>
    </template>
    <Example v-model:step="step" :running />
    <template #footer>
      <output aria-live="off">배치 #{{ Math.floor(step / cycleLength) + 1 }} (총 {{ total }}건)</output>
    </template>
  </PlaygroundExample>
</template>
