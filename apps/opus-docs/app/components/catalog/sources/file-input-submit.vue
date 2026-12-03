<script setup lang="ts">
import { defineFormHandlers } from "@connextable/ui";
const emit = defineEmits<{ submit: [attachment: File | null] }>();

const { bindings: form } = defineFormHandlers({
  submit({ value }) {
    const attachment = value.attachment;
    emit("submit", attachment instanceof File && attachment.name ? attachment : null);
  },
});
</script>

<template>
  <UIForm v-bind="form">
    <UIFormField label="검토 문서" name="attachment">
      <UIFileInput />
    </UIFormField>
    <UIFormSubmit>제출</UIFormSubmit>
  </UIForm>
</template>
