<script setup lang="ts">
import { defineComponentHandlers } from "@connextable/ui";
import { ref } from "vue";

const firstAttempt = ref(true);
const text = ref("릴리스 안내");
const succeeded = ref(false);
const handlers = defineComponentHandlers("Form", {
  async "onSubmit:form"() {
    if (firstAttempt.value) {
      firstAttempt.value = false;
      return { ok: false, failure: { message: "저장 서비스가 응답하지 않았습니다." } };
    }
    return { ok: true };
  },
  "onChange:state"({ current: { submission } }) {
    succeeded.value = submission.status === "succeeded";
  },
});
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }" copy-footer>
    <UIForm v-bind="handlers">
      <UIFormField label="문서 제목" name="title">
        <UIInput v-model="text" />
      </UIFormField>
      <UIFormSummary />
      <div class="example-actions example-actions--column-gap-md"><UIFormSubmit>저장</UIFormSubmit></div>
    </UIForm>
    <template #footer><output>{{ succeeded ? "저장했습니다." : "" }}</output></template>
  </PlaygroundExample>
</template>

<style scoped src="../catalog/example-actions.css" />
