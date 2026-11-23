<script setup lang="ts">
import { UIForm, UIFormField, UIFormSubmit, UIInput, UIFormSummary } from "@connextable/ui";
import { ref } from "vue";

const firstAttempt = ref(true);

function save() {
  if (firstAttempt.value) {
    firstAttempt.value = false;
    throw new Error("저장 서비스가 응답하지 않았습니다.");
  }
}

const text = ref("릴리스 안내");
const succeeded = ref(false);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }" copy-footer>
    <UIForm @state-change="({ submission }: { submission: { status: string } }) => { succeeded = submission.status === 'succeeded' }" :map-submit-error="(error) => ({ message: error instanceof Error ? error.message : '저장 오류' })" @submit="save">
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
