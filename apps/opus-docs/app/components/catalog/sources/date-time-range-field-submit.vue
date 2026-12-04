<script setup lang="ts">
import { defineFormHandlers } from "@connextable/ui";
import { object, optional, string } from "valibot";
import { ref } from "vue";

type Range = NonNullable<InstanceType<typeof import("#components").UIDateTimeRangeField>["$props"]["modelValue"]>;

const initialRange: Range = {
  start: { date: { year: 2026, month: 8, day: 22 }, time: { hour: 9, minute: 0, second: 0, millisecond: 0 } },
  end: { date: { year: 2026, month: 8, day: 22 }, time: { hour: 18, minute: 0, second: 0, millisecond: 0 } },
};

const range = ref<Range | null>(initialRange);

const submitted = defineModel<string>("submitted", { default: "" });

const endpoint = optional(object({ date: optional(string()), time: optional(string()) }));

const { schema, bindings: form } = defineFormHandlers({
  schema: object({ period: optional(object({ start: endpoint, end: endpoint })) }),
  submit({ value: values }) {
    const { start, end } = values.period ?? {};
    submitted.value = start?.date && start.time && end?.date && end.time
      ? `${start.date} ${start.time} ~ ${end.date} ${end.time}`
      : "";
  },
});
</script>

<template>
  <UIForm v-bind="form" :schema>
    <UIDateTimeRangeField v-model="range" name="period" label="예약 기간" precision="minute" />
    <UIFormSubmit style="justify-self: end">제출</UIFormSubmit>
  </UIForm>
</template>
