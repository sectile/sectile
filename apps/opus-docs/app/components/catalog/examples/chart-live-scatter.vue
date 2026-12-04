<script setup lang="ts">
import { shallowRef } from "vue";
import Example, { type Observation } from "../sources/chart-live-scatter.vue";

const observation = shallowRef<Observation>();
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:observation="observation" />
    <template #footer>
      <output v-if="observation" aria-live="off">
        관측 #{{ observation.phase + 1 }} ({{ observation.points }}점), X축 0–{{ observation.maximumLoad }}건, Y축 0–{{ observation.maximumLatency }}ms
      </output>
    </template>
  </PlaygroundExample>
</template>
