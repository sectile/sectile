<script setup lang="ts">
import { defineComponentHandlers } from "@connextable/ui";
import { ref } from "vue";

const initialTitle = "회의 기록";
const title = ref(initialTitle);

const form = defineComponentHandlers("Form", {
  reset() {
    title.value = initialTitle;
  },
});
</script>

<template>
  <UIForm v-bind="form">
    <UIFormField name="title" label="문서 제목">
      <UIInput v-model="title" />
    </UIFormField>
    <UIFormReset size="sm" style="justify-self: end">초기값으로 되돌리기</UIFormReset>
  </UIForm>
</template>
