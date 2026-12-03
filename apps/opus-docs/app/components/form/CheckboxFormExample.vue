<script setup lang="ts">
import { defineComponentHandlers } from "@connextable/ui";
import { ref } from "vue";

const submitted = ref<string | null>(null);
const form = defineComponentHandlers("Form", {
  "onSubmit:form"({ value: values }) {
    submitted.value = String(values.notifications ?? "없음");
  },
});
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }" copy-footer>
    <UIForm v-bind="form">
      <UIFormField name="notifications">
        <UICheckbox label="이메일 알림" />
      </UIFormField>
      <div class="example-actions example-actions--column-gap-md">
        <UIButton type="submit" size="sm">제출</UIButton>
      </div>
    </UIForm>
    <template #footer><output><span v-if="submitted !== null">제출한 값 {{ submitted }}</span></output></template>
  </PlaygroundExample>
</template>

<style scoped src="../catalog/example-actions.css" />
