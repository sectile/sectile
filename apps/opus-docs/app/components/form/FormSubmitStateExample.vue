<script setup lang="ts">
import { ref } from "vue";
import Example from "./FormSubmitStateExampleDemo.vue";
import source from "./FormSubmitStateExampleDemo.vue?example-code&raw";

const succeeded = ref(false);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }" :source="source">
    <Example v-model:succeeded="succeeded" />
    <template #footer><output>{{ succeeded ? "저장했습니다." : "" }}</output></template>
  </PlaygroundExample>
</template>
