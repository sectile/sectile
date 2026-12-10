<script setup lang="ts">
import { defineFormHandlers } from "@connextable/ui";

const saved = defineModel<string>("saved", { default: "" });

const { bindings: form } = defineFormHandlers({
  submit({ value }) {
    const channels = [value.email && "이메일", value.app && "앱"].filter(Boolean);
    if (!channels.length) return { ok: false, failure: { message: "알림을 받을 방법을 하나 이상 선택해 주세요." } };
    saved.value = channels.join(", ");
    return { ok: true };
  },
});
</script>

<template>
  <UIForm v-bind="form">
    <UIFormSummary />
    <UIFormField name="email"><UICheckbox label="이메일 알림" /></UIFormField>
    <UIFormField name="app"><UICheckbox label="앱 알림" /></UIFormField>
    <UIFormSubmit style="justify-self: end" size="sm">알림 설정 저장</UIFormSubmit>
  </UIForm>
</template>
