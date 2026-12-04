<script setup lang="ts">
import { ref } from "vue";
import Example from "../sources/dialog-initial-focus.vue";

const savedName = ref("온라인 스토어");
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:saved-name="savedName" />
    <template #footer><output>정산 계정 표시 이름 {{ savedName }}</output></template>
  </PlaygroundExample>
</template>
