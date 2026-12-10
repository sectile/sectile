<script setup lang="ts">
import { defineFormHandlers } from "@connextable/ui";

const input = defineModel<InstanceType<typeof import("#components").UIFileInput> | null>("input", { default: null });

const submitted = defineModel<string>("submitted", { default: "" });

const { bindings: form } = defineFormHandlers({
  submit({ value: values }) {
    const file = values.attachment;
    submitted.value = file instanceof File && file.name ? `제출한 파일 ${file.name}` : "첨부 없음";
  },
});
</script>

<template>
  <UIForm v-bind="form">
    <UIFormField label="검토 문서" name="attachment">
      <UIFileInput ref="input" />
    </UIFormField>
    <UIFormSubmit>제출</UIFormSubmit>
  </UIForm>
</template>
