<script setup lang="ts">
import { defineFormHandlers } from "@connextable/ui";
import { ref } from "vue";

const result = defineModel<string>("result", { default: "" });

const value = ref<string | null>(null);

const { bindings: form } = defineFormHandlers({
  submit({ value: values }) {
    result.value = String(values.quantity ?? "");
  },
});
</script>

<template>
  <UIForm v-bind="form">
    <UIFormField label="수량" name="quantity" required>
      <UINumberField v-model="value" unit="개" />
    </UIFormField>
    <UIButton style="justify-self: end" type="submit" size="sm">제출</UIButton>
  </UIForm>
</template>
