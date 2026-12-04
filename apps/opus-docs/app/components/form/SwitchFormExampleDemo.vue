<script setup lang="ts">
import { defineFormHandlers } from "@connextable/ui";

const submitted = defineModel<boolean | null>("submitted", { default: null });

const { bindings: form } = defineFormHandlers({
  submit({ value: values }) {
    submitted.value = values.description !== undefined;
  },
});
</script>

<template>
  <UIForm v-bind="form">
    <UIFormField name="description">
      <UISwitch variant="outline" label="설명 표시" />
    </UIFormField>
    <UIButton style="justify-self: end" type="submit" size="sm">제출</UIButton>
  </UIForm>
</template>
