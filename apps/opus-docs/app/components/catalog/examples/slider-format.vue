<script setup lang="ts">
import { ref } from "vue";
import Example from "../sources/slider-format.vue";

const value = ref("40");
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:value="value" />
    <template #footer><output>음량 <strong>{{ value }}%</strong></output></template>
  </PlaygroundExample>
</template>
