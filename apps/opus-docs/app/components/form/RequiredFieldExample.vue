<script setup lang="ts">
import { ref } from "vue";
import Example from "./RequiredFieldExampleDemo.vue";
import source from "./RequiredFieldExampleDemo.vue?example-code&raw";

const submitted = ref(false);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }" :source="source">
    <Example v-model:submitted="submitted" />
    <template #footer><output>{{ submitted ? "제출했습니다." : "" }}</output></template>
  </PlaygroundExample>
</template>
