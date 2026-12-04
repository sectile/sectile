<script setup lang="ts">
import { defineFormHandlers } from "@connextable/ui";
import { ref } from "vue";

const options = [
  { value: "ko", label: "한국어" },
  { value: "en", label: "영어" },
];

const language = ref<string | null>(null);

const submitted = defineModel<boolean>("submitted", { default: false });

const { bindings: form } = defineFormHandlers({
  submit() {
    submitted.value = true;
  },
});
</script>

<template>
  <UIForm v-bind="form">
    <UIFormField label="언어" name="language" required>
      <UISelect v-model="language" :options="options" placeholder="언어를 선택하세요" />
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
