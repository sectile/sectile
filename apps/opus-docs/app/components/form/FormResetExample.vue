<script setup lang="ts">
import { defineComponentHandlers } from "@connextable/ui";
import { ref } from "vue";

const initialTitle = "회의 기록";
const title = ref(initialTitle);
const form = defineComponentHandlers("Form", {
  "onReset:form"() {
    title.value = initialTitle;
  },
});
</script>

<template>
  <UIForm v-bind="form">
    <UIFormField name="title" label="문서 제목">
      <UIInput v-model="title" />
    </UIFormField>
    <div class="example-actions example-actions--column-gap-md">
      <UIFormReset size="sm">초기값으로 되돌리기</UIFormReset>
    </div>
  </UIForm>
</template>

<style scoped src="../catalog/example-actions.css" />
