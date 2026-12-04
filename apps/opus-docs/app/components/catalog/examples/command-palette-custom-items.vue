<script setup lang="ts">
import { ref } from "vue";
import Example from "../sources/command-palette-custom-items.vue";

const selectedCode = ref("");
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:selected-code="selectedCode" />
    <template #footer><output>{{ selectedCode || "항목을 선택하면 문서 번호가 표시됩니다." }}</output></template>
  </PlaygroundExample>
</template>
