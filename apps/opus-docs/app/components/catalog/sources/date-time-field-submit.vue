<script setup lang="ts">
import { defineFormHandlers } from "@connextable/ui";
import { ref } from "vue";

const submitted = defineModel<string>("submitted", { default: "" });

const initial = ref({ date: { year: 2026, month: 8, day: 22 }, time: { hour: 13, minute: 30, second: 0, millisecond: 0 } });

const { bindings: form } = defineFormHandlers({
  submit({ value: values }) {
    submitted.value = String(values.appointment ?? "");
  },
});
</script>

<template>
  <UIForm v-bind="form">
    <UIFormField label="약속 일시" name="appointment" required>
      <UIDateTimeField v-model="initial" precision="minute" />
    </UIFormField>
    <UIFormSubmit style="justify-self: end">제출</UIFormSubmit>
  </UIForm>
</template>
