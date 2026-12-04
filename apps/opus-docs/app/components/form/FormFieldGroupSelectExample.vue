<script setup lang="ts">
import { ref } from "vue";
import Example from "./FormFieldGroupSelectExampleDemo.vue";
import source from "./FormFieldGroupSelectExampleDemo.vue?example-code&raw";

const submitted = ref("");
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }" :source="source">
    <Example v-model:submitted="submitted" />
    <template #footer><output><span v-if="submitted">제출한 연락처 {{ submitted }}</span></output></template>
  </PlaygroundExample>
</template>
