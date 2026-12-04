<script setup lang="ts">
import { defineFormHandlers } from "@connextable/ui";
import { object, optional, string } from "valibot";
import { ref } from "vue";

type Range = NonNullable<InstanceType<typeof import("#components").UIDateRangeField>["$props"]["modelValue"]>;

const initialRange: Range = { start: { year: 2026, month: 8, day: 22 }, end: { year: 2026, month: 8, day: 25 } };

const range = ref<Range | null>(initialRange);

const submitted = defineModel<string>("submitted", { default: "" });

const { schema, bindings: form } = defineFormHandlers({
  schema: object({ period: optional(object({ start: optional(string()), end: optional(string()) })) }),
  submit({ value: values }) {
    const { start, end } = values.period ?? {};
    submitted.value = start && end ? `${start} ~ ${end}` : "";
  },
});
</script>

<template>
  <UIForm v-bind="form" :schema>
    <UIDateRangeField v-model="range" name="period" label="서비스 적용 기간" />
    <div class="example-actions example-actions--column-gap-md"><UIFormSubmit>제출</UIFormSubmit></div>
  </UIForm>
</template>

<style scoped>
.example-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: var(--ui-space-sm);
}

.example-actions--column-gap-md {
  column-gap: var(--ui-space-md);
}
</style>
