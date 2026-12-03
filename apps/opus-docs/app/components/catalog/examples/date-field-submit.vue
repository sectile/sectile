<script setup lang="ts">
import { defineComponentHandlers } from "@connextable/ui";
import { ref } from "vue";

const submitted = ref("");

const selectedDate = ref({ year: 2026, month: 8, day: 22 });
const form = defineComponentHandlers("Form", {
  "onSubmit:form"({ value: values }) {
    submitted.value = String(values.date ?? "");
  },
});
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }" copy-footer>
    <UIForm v-bind="form">
      <UIFormField label="업데이트 날짜" name="date" required>
        <UIDateField v-model="selectedDate" />
      </UIFormField>
      <div class="example-actions example-actions--column-gap-md"><UIFormSubmit>제출</UIFormSubmit></div>
    </UIForm>
    <template #footer><output>{{ submitted }}</output></template>
  </PlaygroundExample>
</template>

<style scoped src="../example-actions.css" />
