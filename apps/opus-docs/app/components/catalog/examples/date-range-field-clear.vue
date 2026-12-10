<script setup lang="ts">
import { ref } from "vue";
import Example from "../sources/date-range-field-clear.vue";

const range = ref<{ start: { year: number; month: number; day: number }; end: { year: number; month: number; day: number } } | null>({
  start: { year: 2026, month: 8, day: 22 },
  end: { year: 2026, month: 8, day: 25 },
})
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:range="range" />
    <template #footer>
      <output>{{ range ? "범위를 선택했습니다." : "범위 값이 비었습니다." }}</output>
    </template>
  </PlaygroundExample>
</template>
