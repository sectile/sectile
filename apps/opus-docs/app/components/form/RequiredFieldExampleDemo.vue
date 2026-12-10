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
    <UIButton style="justify-self: end" type="submit" size="sm">제출</UIButton>
  </UIForm>
</template>
