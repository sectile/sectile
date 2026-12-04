<script setup lang="ts">
import { defineFormHandlers } from "@connextable/ui";
import { object, optional, string } from "valibot";
import { computed, ref } from "vue";

type Range = NonNullable<InstanceType<typeof import("#components").UITimeRangeField>["$props"]["modelValue"]>;

const initialRange: Range = {
  start: { hour: 9, minute: 0, second: 0, millisecond: 0 },
  end: { hour: 17, minute: 30, second: 0, millisecond: 0 },
};

const range = ref<Range | null>(initialRange);

const fieldValues = computed({
  get: () => range.value ?? initialRange,
  set: (value: Range) => { range.value = value; },
});

const submitted = defineModel<string>("submitted", { default: "" });

const { schema, bindings: form } = defineFormHandlers({
  schema: object({ period: optional(object({ start: optional(string()), end: optional(string()) })) }),
  submit({ value: values }) {
    const { start, end } = values.period ?? {};
    submitted.value = start && end ? `${start} ~ ${end}` : "";
  },
});
</script>

<template>
  <UIForm v-bind="form" :schema>
    <UIFormFieldGroup v-model="fieldValues" label="알림 운영 시간" name="period" v-slot="{ field }">
      <UITimeRangeField v-model="range" precision="minute" start-label="시작" end-label="종료">
        <UITimeRangeFieldStartInput :name="field('start').name" />
        <UITimeRangeFieldEndInput :name="field('end').name" />
      </UITimeRangeField>
    </UIFormFieldGroup>
    <UIFormSubmit style="justify-self: end">제출</UIFormSubmit>
  </UIForm>
</template>
