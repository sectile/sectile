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
    <UIFormSubmit style="justify-self: end">제출</UIFormSubmit>
  </UIForm>
</template>
