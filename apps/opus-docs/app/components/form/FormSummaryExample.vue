<script setup lang="ts">
import { ref } from "vue";
import Example from "./FormSummaryExampleDemo.vue";
import source from "./FormSummaryExampleDemo.vue?example-code&raw";

const saved = ref("");
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }" :source="source">
    <Example v-model:saved="saved" />
    <template #footer><output>{{ saved ? `저장한 알림 수신 방법 ${saved}` : "" }}</output></template>
  </PlaygroundExample>
</template>
