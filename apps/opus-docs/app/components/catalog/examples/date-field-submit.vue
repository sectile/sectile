<script setup lang="ts">
import { UIForm, UIFormField, UIFormSubmit, UIDateField } from "@connextable/ui";
import { ref } from "vue";

const submitted = ref("");

const selectedDate = ref({ year: 2026, month: 8, day: 22 });
</script>

<template>
  <UIForm @submit="({ values }) => { submitted = String(values.date ?? '') }">
    <UIFormField label="업데이트 날짜" name="date" required>
      <UIDateField v-model="selectedDate" />
    </UIFormField>
    <div class="example-actions example-actions--column-gap-md"><UIFormSubmit>제출</UIFormSubmit></div>
    <template #output>{{ submitted }}</template>
  </UIForm>
</template>

<style scoped src="../example-actions.css" />
