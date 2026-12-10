<script setup lang="ts">
import { ref } from "vue";
import Example from "./FormServerErrorExampleDemo.vue";
import source from "./FormServerErrorExampleDemo.vue?example-code&raw";

const saved = ref("");
let rejectNext = true;
async function saveTitle() {
  if (rejectNext) {
    rejectNext = false;
    throw new Error("저장 서비스가 응답하지 않았습니다.");
  }
}
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }" :source="source">
    <Example v-model:saved="saved" :save-title="saveTitle" />
    <template #footer><output>{{ saved ? `저장한 문서 ${saved}` : "" }}</output></template>
  </PlaygroundExample>
</template>
