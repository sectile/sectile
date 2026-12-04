<script setup lang="ts">
import { ref } from "vue";
import Example from "./InputFormExampleDemo.vue";
import source from "./InputFormExampleDemo.vue?example-code&raw";

const submittedName = ref("");
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }" :source="source">
    <Example v-model:submitted-name="submittedName" />
    <template #footer><output><span v-if="submittedName">제출한 이름은 {{ submittedName }}입니다.</span></output></template>
  </PlaygroundExample>
</template>
