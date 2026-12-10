<script setup lang="ts">
import { defineFormHandlers } from "@connextable/ui";
import { ref } from "vue";

const name = ref("");

const submitted = defineModel<boolean>("submitted", { default: false });

const { bindings: form } = defineFormHandlers({
  submit() {
    submitted.value = true;
  },
  events: {
    reset() {
      submitted.value = false;
    },
  },
});
</script>

<template>
  <UIForm v-bind="form">
    <UIFormField label="표시 이름">
      <UIInput v-model="name" />
    </UIFormField>
    <div class="example-actions example-actions--column-gap-md">
      <UIFormReset size="sm">초기화</UIFormReset>
      <UIFormSubmit size="sm">제출</UIFormSubmit>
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
