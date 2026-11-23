<script setup lang="ts">
import { UIButton, UIForm, UIFormField, UINumberField } from "@connextable/ui";
import { ref } from "vue";

const result = ref("");
const value = ref<string | null>(null);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }" copy-footer>
    <UIForm @submit="({ values }) => { result = String(values.quantity ?? '') }">
      <UIFormField label="수량" name="quantity" required>
        <UINumberField v-model="value" unit="개" />
      </UIFormField>
      <div class="example-actions example-actions--column-gap-md"><UIButton type="submit" size="sm">제출</UIButton></div>
    </UIForm>
    <template #footer><output>제출값 <strong>{{ result || "제출 전" }}</strong></output></template>
  </PlaygroundExample>
</template>

<style scoped src="../example-actions.css" />
