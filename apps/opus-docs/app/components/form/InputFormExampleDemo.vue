<script setup lang="ts">
import { defineFormHandlers } from "@connextable/ui";
import { ref } from "vue";

const name = ref("");

const submittedName = defineModel<string>("submittedName", { default: "" });

const { bindings: form } = defineFormHandlers({
  submit({ value: values }) {
    submittedName.value = String(values.name ?? "");
  },
});
</script>

<template>
  <UIForm v-bind="form">
    <UIFormField label="이름" name="name">
      <UIInput v-model="name" placeholder="이름을 입력하세요" />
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
