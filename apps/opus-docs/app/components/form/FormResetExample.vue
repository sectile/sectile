<script setup lang="ts">
import { UIForm, UIFormField, UIFormReset, UIInput } from "@connextable/ui";
import { ref } from "vue";

const initialTitle = "회의 기록";
const title = ref(initialTitle);
</script>

<template>
  <UIForm @submit="() => undefined" @reset="title = initialTitle">
    <UIFormField name="title" label="문서 제목">
      <UIInput v-model="title" />
    </UIFormField>
    <div class="example-actions example-actions--column-gap-md">
      <UIFormReset size="sm">초기값으로 되돌리기</UIFormReset>
    </div>
  </UIForm>
</template>

<style scoped src="../catalog/example-actions.css" />
