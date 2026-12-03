<script setup lang="ts">
import { defineComponentHandlers, defineFormHandlers } from "@connextable/ui";
import { ref, useTemplateRef } from "vue";

const input = useTemplateRef("file");
const submitted = ref("");

const selectSampleHandlers = defineComponentHandlers("Button", {
  click() {
    input.value?.selectFiles([new File(["검토용 메모"], "review.txt", { type: "text/plain" })]);
  },
});

const { bindings: form } = defineFormHandlers({
  submit({ value: values }) {
    const file = values.attachment;
    submitted.value = file instanceof File && file.name ? `제출한 파일 ${file.name}` : "첨부 없음";
  },
});
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UIButton size="sm" variant="outline" v-bind="selectSampleHandlers">샘플 파일 선택</UIButton>
    </template>
    <UIForm v-bind="form">
      <UIFormField label="검토 문서" name="attachment">
        <UIFileInput ref="file" />
      </UIFormField>
      <UIFormSubmit>제출</UIFormSubmit>
    </UIForm>
    <template #footer><output>{{ submitted }}</output></template>
  </PlaygroundExample>
</template>
