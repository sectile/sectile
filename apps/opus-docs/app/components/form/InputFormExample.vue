<script setup lang="ts">
import { defineComponentHandlers } from "@connextable/ui";
import { ref } from "vue";

const name = ref("");
const submittedName = ref("");
const form = defineComponentHandlers("Form", {
  "onSubmit:form"({ value: values }) {
    submittedName.value = String(values.name ?? "");
  },
});
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }" copy-footer>
    <UIForm v-bind="form">
      <UIFormField label="이름" name="name">
        <UIInput v-model="name" placeholder="이름을 입력하세요" />
      </UIFormField>
      <div class="example-actions example-actions--column-gap-md">
        <UIButton type="submit" size="sm">제출</UIButton>
      </div>
    </UIForm>
    <template #footer><output><span v-if="submittedName">제출한 이름은 {{ submittedName }}입니다.</span></output></template>
  </PlaygroundExample>
</template>

<style scoped src="../catalog/example-actions.css" />
