<script setup lang="ts">
import { defineComponentHandlers } from "@connextable/ui";
import { ref } from "vue";

const options = [
  { value: "ko", label: "한국어" },
  { value: "en", label: "영어" },
];
const language = ref<string | null>(null);
const submitted = ref(false);
const form = defineComponentHandlers("Form", {
  "onSubmit:form"() {
    submitted.value = true;
  },
});
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }" copy-footer>
    <UIForm v-bind="form">
      <UIFormField label="언어" name="language" required>
        <UISelect v-model="language" :options="options" placeholder="언어를 선택하세요" />
      </UIFormField>
      <div class="example-actions example-actions--column-gap-md">
        <UIButton type="submit" size="sm">제출</UIButton>
      </div>
    </UIForm>
    <template #footer><output>{{ submitted ? "제출했습니다." : "" }}</output></template>
  </PlaygroundExample>
</template>

<style scoped src="../catalog/example-actions.css" />
