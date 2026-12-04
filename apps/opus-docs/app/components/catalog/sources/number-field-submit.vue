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
    <div class="example-actions example-actions--column-gap-md"><UIButton type="submit" size="sm">제출</UIButton></div>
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
