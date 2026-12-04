<script setup lang="ts">
import { ref } from "vue";
import Example from "../sources/slider-step.vue";

const volume = ref("50");
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:volume="volume" />
    <template #footer><output>볼륨 <strong>{{ volume }}%</strong></output></template>
  </PlaygroundExample>
</template>
