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
    <UIButton style="justify-self: end" type="submit" size="sm">제출</UIButton>
  </UIForm>
</template>
