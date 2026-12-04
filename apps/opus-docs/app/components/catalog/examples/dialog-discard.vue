<script setup lang="ts">
import { ref } from "vue";
import Example from "../sources/dialog-discard.vue";

const saved = ref("주문 OR-1142의 부분 환불 금액을 확인했습니다.");
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:saved="saved" />
    <template #footer><output>11월 정산 인수인계 메모 {{ saved || '저장된 메모 없음' }}</output></template>
  </PlaygroundExample>
</template>
