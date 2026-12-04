<script setup lang="ts">
import { ref } from "vue";
import Example from "./CompositeFieldsExampleDemo.vue";
import source from "./CompositeFieldsExampleDemo.vue?example-code&raw";

const submitted = ref("");
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }" :source="source">
    <Example v-model:submitted="submitted" />
    <template #footer><output>{{ submitted }}</output></template>
  </PlaygroundExample>
</template>
