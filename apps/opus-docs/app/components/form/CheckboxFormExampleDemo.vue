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
    <div class="example-actions example-actions--column-gap-md">
      <UIButton type="submit" size="sm">제출</UIButton>
    </div>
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
