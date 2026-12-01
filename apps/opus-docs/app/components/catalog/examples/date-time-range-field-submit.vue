<script setup lang="ts">
import {
  DateTimeRangeField as UIDateTimeRangeField,
  type FormSubmitEvent,
} from "@connextable/ui";
import { ref } from "vue";

type Range = NonNullable<InstanceType<typeof UIDateTimeRangeField>["$props"]["modelValue"]>;
const initialRange: Range = {
  start: { date: { year: 2026, month: 8, day: 22 }, time: { hour: 9, minute: 0, second: 0, millisecond: 0 } },
  end: { date: { year: 2026, month: 8, day: 22 }, time: { hour: 18, minute: 0, second: 0, millisecond: 0 } },
};
const range = ref<Range | null>(initialRange);
const submitted = ref("");

type SubmittedEndpoint = { date?: string; time?: string };

function submit({ values }: FormSubmitEvent<{ period?: { start?: SubmittedEndpoint; end?: SubmittedEndpoint } }>) {
  const { start, end } = values.period ?? {};
  submitted.value = start?.date && start.time && end?.date && end.time
    ? `${start.date} ${start.time} ~ ${end.date} ${end.time}`
    : "";
}
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }" copy-footer>
    <UIForm @submit="submit">
      <UIDateTimeRangeField v-model="range" name="period" label="예약 기간" precision="minute" />
      <div class="example-actions example-actions--column-gap-md"><UIFormSubmit>제출</UIFormSubmit></div>
    </UIForm>
    <template #footer><output><span v-if="submitted">제출한 범위 {{ submitted }}</span></output></template>
  </PlaygroundExample>
</template>

<style scoped src="../example-actions.css" />
