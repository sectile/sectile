<script setup lang="ts">
import { ref } from "vue";

const name = ref("");
const submitted = ref(false);

function handleSubmit() {
  submitted.value = true;
}

function handleReset() {
  submitted.value = false;
}
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }" copy-footer>
    <UIForm :submit="handleSubmit" @reset="handleReset">
      <UIFormField label="표시 이름">
        <UIInput v-model="name" />
      </UIFormField>
      <div class="example-actions example-actions--column-gap-md">
        <UIFormReset size="sm">초기화</UIFormReset>
        <UIFormSubmit size="sm">제출</UIFormSubmit>
      </div>
    </UIForm>
    <template #footer><output>{{ submitted ? "제출했습니다." : "" }}</output></template>
  </PlaygroundExample>
</template>

<style scoped src="../catalog/example-actions.css" />
