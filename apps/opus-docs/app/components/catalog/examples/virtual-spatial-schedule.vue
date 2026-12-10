<script setup lang="ts">
import { ref } from "vue";
import Example from "../sources/virtual-spatial-schedule.vue";

const delayed = ref(false);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISwitch v-model="delayed" variant="outline" size="sm" label="품질 검사 지연" />
    </template>
    <Example v-model:delayed="delayed" />
    <template #footer>
      <output aria-live="polite">{{ delayed ? "품질 검사에 지연을 반영했습니다." : "최초 작업 일정" }}</output>
    </template>
  </PlaygroundExample>
</template>
