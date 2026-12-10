<script setup lang="ts">
import { ref } from "vue";
import Example from "./DynamicFieldsExampleDemo.vue";
import source from "./DynamicFieldsExampleDemo.vue?example-code&raw";

const submittedItems = ref<string[]>([]);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }" :source="source">
    <Example v-model:submitted-items="submittedItems" />
    <template #footer><output><span v-if="submittedItems.length">제출한 항목 {{ submittedItems.join(", ") }}</span></output></template>
  </PlaygroundExample>
</template>
