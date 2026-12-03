<script setup lang="ts">
import { defineComponentHandlers, DateRangeField as UIDateRangeField } from "@connextable/ui";
import { object, optional, string } from "valibot";
import { ref } from "vue";

type Range = NonNullable<InstanceType<typeof UIDateRangeField>["$props"]["modelValue"]>;
const initialRange: Range = { start: { year: 2026, month: 8, day: 22 }, end: { year: 2026, month: 8, day: 25 } };
const range = ref<Range | null>(initialRange);
const submitted = ref("");

const schema = object({ period: optional(object({ start: optional(string()), end: optional(string()) })) });

const form = defineComponentHandlers("Form", {}, {
  schema,
  submit({ value: values }) {
    const { start, end } = values.period ?? {};
    submitted.value = start && end ? `${start} ~ ${end}` : "";
  },
});
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }" copy-footer>
    <UIForm v-bind="form" :schema>
      <UIDateRangeField v-model="range" name="period" label="서비스 적용 기간" />
      <div class="example-actions example-actions--column-gap-md"><UIFormSubmit>제출</UIFormSubmit></div>
    </UIForm>
    <template #footer><output><span v-if="submitted">제출한 범위 {{ submitted }}</span></output></template>
  </PlaygroundExample>
</template>

<style scoped src="../example-actions.css" />
