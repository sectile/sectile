<script setup lang="ts">
import { defineComponentHandlers, type DateValue } from "@connextable/ui";
import { ref } from "vue";

const selected = ref<DateValue | null>({ year: 2026, month: 8, day: 24 });
const submitted = ref("");
const form = defineComponentHandlers("Form", {
  "onSubmit:form"({ value: values }) {
    submitted.value = String(values.releaseDate ?? "");
  },
});
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }" copy-footer>
    <UIForm v-bind="form">
      <UIDateField v-model="selected" label="배포 날짜" />
      <UICalendar v-model="selected" name="releaseDate" label="배포 달력" />
      <div class="example-actions example-actions--column-gap-md"><UIFormSubmit>제출</UIFormSubmit></div>
    </UIForm>
    <template #footer><output><span v-if="submitted">{{ submitted }}</span></output></template>
  </PlaygroundExample>
</template>

<style scoped src="../example-actions.css" />
