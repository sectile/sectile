<script setup lang="ts">
import { DateField as UIDateField, useTemporalDisplay } from "@connextable/ui";
import { ref } from "vue";

type DateValue = InstanceType<typeof UIDateField>["$props"]["modelValue"];
const value = ref<DateValue>({ year: 2026, month: 8, day: 22 });
const display = useTemporalDisplay();
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <div>
      <UIDateField v-model="value" label="서비스 시작일" />
    </div>
    <template #footer>
      <output>{{ value ? `확정 날짜 ${display.date(value)}` : "확정한 날짜 없음" }}</output>
    </template>
  </PlaygroundExample>
</template>
