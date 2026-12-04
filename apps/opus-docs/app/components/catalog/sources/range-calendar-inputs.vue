<script setup lang="ts">
import { defineFormHandlers } from "@connextable/ui";
import { object, optional, string } from "valibot";
import { ref } from "vue";

const stay = ref({
  start: { year: 2026, month: 8, day: 22 },
  end: { year: 2026, month: 8, day: 25 },
});

const submitted = defineModel<string>("submitted", { default: "" });

const { schema, bindings: form } = defineFormHandlers({
  schema: object({ stay: optional(object({ start: optional(string()), end: optional(string()) })) }),
  submit({ value: values }) {
    const { start, end } = values.stay ?? {};
    submitted.value = start && end ? `${start} – ${end}` : "";
  },
});
</script>

<template>
  <UIForm v-bind="form" :schema>
    <UIRangeCalendar v-model="stay" name="stay" label="숙박 기간" />
    <UIFormSubmit style="justify-self: end">제출</UIFormSubmit>
  </UIForm>
</template>
