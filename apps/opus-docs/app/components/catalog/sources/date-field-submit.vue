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
