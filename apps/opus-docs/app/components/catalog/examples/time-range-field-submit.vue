<script setup lang="ts">
import { defineComponentHandlers, TimeRangeField as UITimeRangeField } from "@connextable/ui";
import { object, optional, string } from "valibot";
import { computed, ref } from "vue";

type Range = NonNullable<InstanceType<typeof UITimeRangeField>["$props"]["modelValue"]>;
const initialRange: Range = {
  start: { hour: 9, minute: 0, second: 0, millisecond: 0 },
  end: { hour: 17, minute: 30, second: 0, millisecond: 0 },
};
const range = ref<Range | null>(initialRange);
const fieldValues = computed({
  get: () => range.value ?? initialRange,
  set: (value: Range) => { range.value = value; },
});
const submitted = ref("");

const schema = object({ period: optional(object({ start: optional(string()), end: optional(string()) })) });

const form = defineComponentHandlers("Form", {}, {
  schema,
  submit({ value: values }) {
    const { start, end } = values.period ?? {};
    submitted.value = start && end ? `${start} ~ ${end}` : "";
  },
});
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }" copy-footer>
    <UIForm v-bind="form" :schema>
      <UIFormFieldGroup v-model="fieldValues" label="알림 운영 시간" name="period" v-slot="{ field }">
        <UITimeRangeField v-model="range" precision="minute" start-label="시작" end-label="종료">
          <UITimeRangeFieldStartInput :name="field('start').name" />
          <UITimeRangeFieldEndInput :name="field('end').name" />
        </UITimeRangeField>
      </UIFormFieldGroup>
      <div class="example-actions example-actions--column-gap-md"><UIFormSubmit>제출</UIFormSubmit></div>
    </UIForm>
    <template #footer><output><span v-if="submitted">제출한 범위 {{ submitted }}</span></output></template>
  </PlaygroundExample>
</template>

<style scoped src="../example-actions.css" />
