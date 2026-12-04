<script setup lang="ts">
import { defineFormHandlers, type DateValue } from "@connextable/ui";
import { ref } from "vue";

const selected = ref<DateValue | null>({ year: 2026, month: 8, day: 24 });

const submitted = defineModel<string>("submitted", { default: "" });

const { bindings: form } = defineFormHandlers({
  submit({ value: values }) {
    submitted.value = String(values.releaseDate ?? "");
  },
});
</script>

<template>
  <UIForm v-bind="form">
    <UIDateField v-model="selected" label="배포 날짜" />
    <UICalendar v-model="selected" name="releaseDate" label="배포 달력" />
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
