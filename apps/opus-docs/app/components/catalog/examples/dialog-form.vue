<script setup lang="ts">
import { ref } from "vue";
import Example from "../sources/dialog-form.vue";

const tasks = ref(["보류 주문 확인"]);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:tasks="tasks" />
    <template #footer><output>정산 검토 작업 {{ tasks.length }}개</output></template>
  </PlaygroundExample>
</template>
