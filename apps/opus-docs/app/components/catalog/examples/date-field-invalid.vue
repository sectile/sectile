<script setup lang="ts">
import { useTemporalDisplay } from "@connextable/ui";
import { ref } from "vue";
import Example from "../sources/date-field-invalid.vue";

type DateValue = InstanceType<typeof import("#components").UIDateField>["$props"]["modelValue"];

const value = ref<DateValue>({ year: 2026, month: 8, day: 22 });

const display = useTemporalDisplay();
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:value="value" />
    <template #footer>
      <output>{{ value ? `확정 날짜 ${display.date(value)}` : "확정한 날짜 없음" }}</output>
    </template>
  </PlaygroundExample>
</template>
