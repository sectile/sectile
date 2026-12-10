<script setup lang="ts">
import { defineFormHandlers } from "@connextable/ui";
import { array, minLength, object, optional, pipe, string, transform, union } from "valibot";

const channels = ["메일", "문자", "앱"];

const submitted = defineModel<string>("submitted", { default: "" });

const succeeded = defineModel<boolean>("succeeded", { default: false });

const { schema, bindings: form } = defineFormHandlers({
  schema: object({
    channels: pipe(
      optional(union([string(), array(string())]), []),
      transform(value => typeof value === "string" ? [value] : value),
      minLength(1, "알림 채널을 하나 이상 선택하세요."),
    ),
  }),
  submit({ value: values }) {
    submitted.value = values.channels.join(", ");
  },
});
</script>

<template>
  <UIForm v-bind="form" :schema :transition="({ current }) => succeeded = current.submission.status === 'succeeded'">
    <UIFormField name="channels" label="알림 채널">
      <UICheckboxGroup :items="channels" />
    </UIFormField>
    <UIFormSubmit style="justify-self: end">제출</UIFormSubmit>
  </UIForm>
</template>
