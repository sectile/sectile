<script setup lang="ts">
import { UIRangeCalendar, UIForm, UIFormSubmit } from "@connextable/ui";
import { ref } from "vue";

const stay = ref({
  start: { year: 2026, month: 8, day: 22 },
  end: { year: 2026, month: 8, day: 25 },
});
const submitted = ref("");

function submit({ values }: { values: Record<string, unknown> }) {
  const range = values.stay as { start: string; end: string } | undefined;
  submitted.value = range ? `${range.start} – ${range.end}` : "";
}
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }" copy-footer>
    <UIForm @submit="submit">
      <UIRangeCalendar v-model="stay" name="stay" label="숙박 기간" />
      <div class="example-actions example-actions--column-gap-md"><UIFormSubmit>제출</UIFormSubmit></div>
    </UIForm>
    <template #footer><output><span v-if="submitted">{{ submitted }}</span></output></template>
  </PlaygroundExample>
</template>

<style scoped src="../example-actions.css" />
