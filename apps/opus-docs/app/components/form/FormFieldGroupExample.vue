<script setup lang="ts">
import { ref } from "vue";
import Example from "./FormFieldGroupExampleDemo.vue";
import source from "./FormFieldGroupExampleDemo.vue?example-code&raw";

const submitted = ref("");
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }" :source="source">
    <Example v-model:submitted="submitted" />
    <template #footer><output><span v-if="submitted">제출한 작성자 {{ submitted }}</span></output></template>
  </PlaygroundExample>
</template>
