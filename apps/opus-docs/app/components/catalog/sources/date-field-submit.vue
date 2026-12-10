<script setup lang="ts">
import { defineFormHandlers } from "@connextable/ui";
import { ref } from "vue";

const submitted = defineModel<string>("submitted", { default: "" });

const selectedDate = ref({ year: 2026, month: 8, day: 22 });

const { bindings: form } = defineFormHandlers({
  submit({ value: values }) {
    submitted.value = String(values.date ?? "");
  },
});
</script>

<template>
  <UIForm v-bind="form">
    <UIFormField label="업데이트 날짜" name="date" required>
      <UIDateField v-model="selectedDate" />
    </UIFormField>
    <UIFormSubmit style="justify-self: end">제출</UIFormSubmit>
  </UIForm>
</template>
