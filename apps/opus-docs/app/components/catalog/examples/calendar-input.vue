<script setup lang="ts">
import { UICalendar, UIDateField, UIForm, UIFormSubmit, type UIDateValue } from "@connextable/ui";
import { ref } from "vue";

const selected = ref<UIDateValue | null>({ year: 2026, month: 8, day: 24 });
const submitted = ref("");
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }" copy-footer>
    <UIForm @submit="({ values }) => { submitted = String(values.releaseDate ?? '') }">
      <UIDateField v-model="selected" label="배포 날짜" />
      <UICalendar v-model="selected" name="releaseDate" label="배포 달력" />
      <div class="example-actions example-actions--column-gap-md"><UIFormSubmit>제출</UIFormSubmit></div>
    </UIForm>
    <template #footer><output><span v-if="submitted">{{ submitted }}</span></output></template>
  </PlaygroundExample>
</template>

<style scoped src="../example-actions.css" />
