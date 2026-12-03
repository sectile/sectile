<script setup lang="ts">
import { defineComponentHandlers } from "@connextable/ui";
import { object, string } from "valibot";
import { ref } from "vue";
import source from "./FormSubmitExample.vue?example-code&raw";

const submitted = ref("");
const form = defineComponentHandlers("Form", {
  schema: object({ name: string() }),
  "onSubmit:form"({ value: values }) {
    submitted.value = values.name;
  },
  "onReset:form"() {
    submitted.value = "";
  },
});
</script>

<template>
  <PlaygroundExample
    id="form-submit"
    title="타입이 지정된 값 제출하기"
    description="필드의 name을 스키마 키와 맞춥니다. defineComponentHandlers는 스키마 출력에서 onSubmit:form의 value 타입을 추론합니다."
    :source="source"
    copy-footer
  >
    <UIForm v-bind="form">
      <UIFormField name="name" label="이름" required>
        <UIInput />
      </UIFormField>
      <div class="example-actions example-actions--column-gap-md">
        <UIFormReset size="sm">초기화</UIFormReset>
        <UIFormSubmit size="sm">제출</UIFormSubmit>
      </div>
    </UIForm>
    <template #footer><output>{{ submitted ? `${submitted} 제출 완료` : "제출 전" }}</output></template>
  </PlaygroundExample>
</template>

<style scoped src="../catalog/example-actions.css" />
