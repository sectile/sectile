<script setup lang="ts">
import { defineFormHandlers } from "@connextable/ui";
import { object, string } from "valibot";
import { ref } from "vue";
import source from "./FormSubmitExample.vue?example-code&raw";

const submitted = ref("");

const { schema, bindings: form } = defineFormHandlers({
  schema: object({ name: string() }),
  submit({ value }) {
    submitted.value = value.name;
  },
  events: {
    reset() {
      submitted.value = "";
    },
  },
});
</script>

<template>
  <PlaygroundExample
    id="form-submit"
    title="타입이 지정된 값 제출하기"
    description="필드의 name을 스키마 키와 맞춥니다. defineFormHandlers가 반환한 schema를 Form에 연결하면, 검증과 변환을 마친 값을 submit의 value에서 받습니다."
    :source="source"
    copy-footer
  >
    <UIForm v-bind="form" :schema>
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
