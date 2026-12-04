<script setup lang="ts">
import { ref, shallowRef } from "vue";
import Example, { initialLatest, format } from "../sources/chart-candlestick.vue";

const latest = shallowRef(initialLatest);
const running = ref(false);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UIButton size="sm" variant="outline" @click="running = !running">{{ running ? "일시정지" : "재생" }}</UIButton>
    </template>
    <Example v-model:latest-reading="latest" :running />
    <template #footer>
      <output aria-live="off">
        <strong>{{ format.format(latest.date) }}</strong> 시가 {{ latest.open }}, 고가 {{ latest.high }}, 저가 {{ latest.low }}, 종가 {{ latest.close }}
      </output>
    </template>
  </PlaygroundExample>
</template>
