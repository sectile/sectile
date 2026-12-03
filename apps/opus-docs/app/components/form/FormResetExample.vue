<script setup lang="ts">
import { ref } from "vue";

const initialTitle = "회의 기록";
const title = ref(initialTitle);
function handleReset() {
  title.value = initialTitle;
}
</script>

<template>
  <UIForm @reset="handleReset">
    <UIFormField name="title" label="문서 제목">
      <UIInput v-model="title" />
    </UIFormField>
    <div class="example-actions example-actions--column-gap-md">
      <UIFormReset size="sm">초기값으로 되돌리기</UIFormReset>
    </div>
  </UIForm>
</template>

<style scoped src="../catalog/example-actions.css" />
