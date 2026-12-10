<script setup lang="ts">
import { defineFormHandlers } from "@connextable/ui";
import { object, optional, string } from "valibot";

const { panelWidth } = defineProps<{ panelWidth?: string }>();
const submitted = defineModel<string>("submitted", { default: "" });

const { schema, bindings: form } = defineFormHandlers({
  schema: object({ period: optional(object({ start: optional(string()), end: optional(string()) })) }),
  submit({ value }) {
    const { start, end } = value.period ?? {};
    submitted.value = start && end ? `${start} ~ ${end}` : "";
  },
});
</script>

<template>
  <UIPopover trigger-label="기간 대조" title="기간별 기록 대조" :panel-width="panelWidth">
    <template #body>
      <UIForm v-bind="form" :schema layout="horizontal">
        <UIFormField label="접수 기간" name="period">
          <UIDateRangeField />
        </UIFormField>
        <UIFormSubmit>대조 요청</UIFormSubmit>
      </UIForm>
    </template>
  </UIPopover>
</template>
