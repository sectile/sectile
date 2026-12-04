<script setup lang="ts">
import { defineFormHandlers } from "@connextable/ui";
import { ref } from "vue";

const options = [
  { value: "compact", label: "간결하게" },
  { value: "comfortable", label: "여유 있게" },
];

const submitted = defineModel<string>("submitted", { default: "" });

const selected = ref("compact");

const { bindings: form } = defineFormHandlers({
  submit({ value: values }) {
    submitted.value = String(values.density ?? "");
  },
});
</script>

<template>
  <UIForm v-bind="form">
    <UIFormField name="density">
      <UIRadioGroup label="화면 밀도" :options="options" v-model="selected" />
    </UIFormField>
    <UIButton style="justify-self: end" type="submit" size="sm">제출</UIButton>
  </UIForm>
</template>
