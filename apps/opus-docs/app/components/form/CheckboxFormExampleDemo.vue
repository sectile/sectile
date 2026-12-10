<script setup lang="ts">
import { defineFormHandlers } from "@connextable/ui";

const submitted = defineModel<string | null>("submitted", { default: null });

const { bindings: form } = defineFormHandlers({
  submit({ value: values }) {
    submitted.value = String(values.notifications ?? "없음");
  },
});
</script>

<template>
  <UIForm v-bind="form">
    <UIFormField name="notifications">
      <UICheckbox label="이메일 알림" />
    </UIFormField>
    <UIButton style="justify-self: end" type="submit" size="sm">제출</UIButton>
  </UIForm>
</template>
