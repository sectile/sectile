<script setup lang="ts">
import { ref } from "vue";
import Example from "../sources/dialog-async.vue";

const saved = ref("12월 5일에 지급 예정액을 확인해 주세요.");
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:saved="saved" />
    <template #footer><output>정산팀 지급 예정 알림 {{ saved }}</output></template>
  </PlaygroundExample>
</template>
