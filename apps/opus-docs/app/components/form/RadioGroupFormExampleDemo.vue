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
    <div class="example-actions example-actions--column-gap-md">
      <UIButton type="submit" size="sm">제출</UIButton>
    </div>
  </UIForm>
</template>

<style scoped>
.example-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: var(--ui-space-sm);
}

.example-actions--column-gap-md {
  column-gap: var(--ui-space-md);
}
</style>
