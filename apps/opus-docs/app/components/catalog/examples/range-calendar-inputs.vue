<script setup lang="ts">
import { object, optional, string } from "valibot";
import { ref } from "vue";

const stay = ref({
  start: { year: 2026, month: 8, day: 22 },
  end: { year: 2026, month: 8, day: 25 },
});
const submitted = ref("");

const schema = object({ stay: optional(object({ start: optional(string()), end: optional(string()) })) });
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }" copy-footer>
    <UIForm :schema :submit='({ value: values }) => {
          const { start, end } = values.stay ?? {};
          submitted = start && end ? `${start} – ${end}` : "";
      }'>
      <UIRangeCalendar v-model="stay" name="stay" label="숙박 기간" />
      <div class="example-actions example-actions--column-gap-md"><UIFormSubmit>제출</UIFormSubmit></div>
    </UIForm>
    <template #footer><output><span v-if="submitted">{{ submitted }}</span></output></template>
  </PlaygroundExample>
</template>

<style scoped src="../example-actions.css" />
