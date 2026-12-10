<script setup lang="ts">
import { ref } from "vue";
import Example from "./FormFieldGroupModelsExampleDemo.vue";
import source from "./FormFieldGroupModelsExampleDemo.vue?example-code&raw";

const hours = ref("09");
const minutes = ref("30");
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }" :source="source">
    <Example v-model:hours="hours" v-model:minutes="minutes" />
    <template #footer><output>{{ hours }}:{{ minutes }}</output></template>
  </PlaygroundExample>
</template>
