<script setup lang="ts">
import { ref } from "vue";
import Example from "./FormSchemaExampleDemo.vue";
import source from "./FormSchemaExampleDemo.vue?example-code&raw";

const submitted = ref<number>();
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }" :source="source">
    <Example v-model:submitted="submitted" />
    <template #footer><output><span v-if="submitted !== undefined">제출한 수량 {{ submitted }}개</span></output></template>
  </PlaygroundExample>
</template>
