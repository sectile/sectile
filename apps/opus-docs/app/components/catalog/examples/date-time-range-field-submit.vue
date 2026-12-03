<script setup lang="ts">
import { defineComponentHandlers, DateTimeRangeField as UIDateTimeRangeField } from "@connextable/ui";
import { object, optional, string } from "valibot";
import { ref } from "vue";

type Range = NonNullable<InstanceType<typeof UIDateTimeRangeField>["$props"]["modelValue"]>;
const initialRange: Range = {
  start: { date: { year: 2026, month: 8, day: 22 }, time: { hour: 9, minute: 0, second: 0, millisecond: 0 } },
  end: { date: { year: 2026, month: 8, day: 22 }, time: { hour: 18, minute: 0, second: 0, millisecond: 0 } },
};
const range = ref<Range | null>(initialRange);
const submitted = ref("");

const endpoint = optional(object({ date: optional(string()), time: optional(string()) }));
const schema = object({ period: optional(object({ start: endpoint, end: endpoint })) });

const form = defineComponentHandlers("Form", {}, {
  schema,
  submit({ value: values }) {
    const { start, end } = values.period ?? {};
    submitted.value = start?.date && start.time && end?.date && end.time
      ? `${start.date} ${start.time} ~ ${end.date} ${end.time}`
      : "";
  },
});
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }" copy-footer>
    <UIForm v-bind="form" :schema>
      <UIDateTimeRangeField v-model="range" name="period" label="예약 기간" precision="minute" />
      <div class="example-actions example-actions--column-gap-md"><UIFormSubmit>제출</UIFormSubmit></div>
    </UIForm>
    <template #footer><output><span v-if="submitted">제출한 범위 {{ submitted }}</span></output></template>
  </PlaygroundExample>
</template>

<style scoped src="../example-actions.css" />
