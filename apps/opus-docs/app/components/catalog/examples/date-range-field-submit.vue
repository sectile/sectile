<script setup lang="ts">
import {
  UIDateRangeField,
  UIDateRangeFieldStartInput,
  UIDateRangeFieldEndInput,
  UIForm,
  UIFormFieldGroup,
  UIFormSubmit,
  type UIFormSubmitEvent,
} from "@connextable/ui";
import { computed, ref } from "vue";

type Range = NonNullable<InstanceType<typeof UIDateRangeField>["$props"]["modelValue"]>;
const initialRange: Range = { start: { year: 2026, month: 8, day: 22 }, end: { year: 2026, month: 8, day: 25 } };
const range = ref<Range | null>(initialRange);
const fieldValues = computed({
  get: () => range.value ?? initialRange,
  set: (value: Range) => { range.value = value; },
});
const submitted = ref("");

function submit({ values }: UIFormSubmitEvent<{ period?: { start?: string; end?: string } }>) {
  const { start, end } = values.period ?? {};
  submitted.value = start && end ? `${start} ~ ${end}` : "";
}
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }" copy-footer>
    <UIForm @submit="submit">
      <UIFormFieldGroup v-model="fieldValues" label="서비스 적용 기간" name="period" v-slot="{ field }">
        <UIDateRangeField v-model="range" start-label="시작" end-label="종료">
          <UIDateRangeFieldStartInput :name="field('start').name" />
          <UIDateRangeFieldEndInput :name="field('end').name" />
        </UIDateRangeField>
      </UIFormFieldGroup>
      <div class="example-actions example-actions--column-gap-md"><UIFormSubmit>제출</UIFormSubmit></div>
    </UIForm>
    <template #footer><output><span v-if="submitted">제출한 범위 {{ submitted }}</span></output></template>
  </PlaygroundExample>
</template>

<style scoped src="../example-actions.css" />
