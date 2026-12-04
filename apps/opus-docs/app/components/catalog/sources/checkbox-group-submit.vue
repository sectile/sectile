<script setup lang="ts">
import { defineFormHandlers } from "@connextable/ui";

const channels = ["메일", "문자", "앱"];

const result = defineModel<string[]>("result", { default: () => [] });

const { bindings: form } = defineFormHandlers({
  submit({ value: values }) {
    const { channels } = values;
    result.value = Array.isArray(channels) ? channels.map(String) : typeof channels === "string" ? [channels] : [];
  },
});
</script>

<template>
  <UIForm v-bind="form">
    <UIFormField label="알림 채널" name="channels">
      <UICheckboxGroup :items="channels" />
    </UIFormField>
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
