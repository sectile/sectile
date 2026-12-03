<script setup lang="ts">
import { defineComponentHandlers } from "@connextable/ui";
import { ref, useTemplateRef } from "vue";

const input = useTemplateRef("file");
const submitted = ref("");

const selectSampleHandlers = defineComponentHandlers("Button", {
  onClick() {
    input.value?.selectFiles([new File(["검토용 메모"], "review.txt", { type: "text/plain" })]);
  },
});

const form = defineComponentHandlers("Form", {
  "onSubmit:form"({ value: values }) {
    const file = values.attachment;
    submitted.value = file instanceof File && file.name ? `제출한 파일 ${file.name}` : "첨부 없음";
  },
});
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }" copy-footer>
    <UIForm v-bind="form">
      <UIFormField label="검토 문서" name="attachment">
        <UIFileInput ref="file" />
      </UIFormField>
      <div class="example-actions example-actions--column-gap-md">
        <UIButton size="sm" variant="outline" v-bind="selectSampleHandlers">샘플 파일 선택</UIButton>
        <UIButton type="submit">제출</UIButton>
      </div>
    </UIForm>
    <template #footer><output>{{ submitted }}</output></template>
  </PlaygroundExample>
</template>

<style scoped src="../example-actions.css" />
