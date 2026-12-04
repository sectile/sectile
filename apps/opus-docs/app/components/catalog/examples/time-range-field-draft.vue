<script setup lang="ts">
import { ref } from "vue";
import Example from "../sources/time-range-field-draft.vue";

const range = ref({ start: { hour: 9, minute: 30, second: 0, millisecond: 0 }, end: { hour: 17, minute: 45, second: 0, millisecond: 0 } });
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:range="range" />
    <template #footer>
      <output>{{ range ? "시작과 종료 시간이 확정됐습니다." : "확정한 범위 없음" }}</output>
    </template>
  </PlaygroundExample>
</template>
