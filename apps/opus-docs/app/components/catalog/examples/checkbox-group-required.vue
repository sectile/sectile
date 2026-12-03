<script setup lang="ts">
import { defineComponentHandlers } from "@connextable/ui";
import { array, minLength, object, optional, pipe, string, transform, union } from "valibot";
import { ref } from "vue";

const channels = ["메일", "문자", "앱"];
const submitted = ref("");

const schema = object({
  channels: pipe(
    optional(union([string(), array(string())]), []),
    transform(value => typeof value === "string" ? [value] : value),
    minLength(1, "알림 채널을 하나 이상 선택하세요."),
  ),
});
const succeeded = ref(false);
const form = defineComponentHandlers("Form", {
  schema,
  "onSubmit:form"({ value: values }) {
    submitted.value = values.channels.join(", ");
  },
  "onChange:state"({ current: { submission } }) {
    succeeded.value = submission.status === "succeeded";
  },
});
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }" copy-footer>
    <UIForm v-bind="form">
      <UIFormField name="channels" label="알림 채널">
        <UICheckboxGroup :items="channels" />
      </UIFormField>
      <div class="example-actions example-actions--column-gap-md"><UIFormSubmit>제출</UIFormSubmit></div>
    </UIForm>
    <template #footer><output><span v-if="succeeded">제출한 채널 {{ submitted }}</span></output></template>
  </PlaygroundExample>
</template>

<style scoped src="../example-actions.css" />
