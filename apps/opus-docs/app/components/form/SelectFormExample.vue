<script setup lang="ts">
import { defineFormHandlers } from "@connextable/ui";
import { ref } from "vue";

const options = [
  { value: "spacious", label: "여백 넓게" },
  { value: "standard", label: "기본" },
  { value: "compact", label: "촘촘하게" },
];
const submitted = ref("");
const initialDensity = "standard";
const density = ref<string | null>(initialDensity);

const { bindings: form } = defineFormHandlers({
  submit({ value: values }) {
    submitted.value = String(values.density || "미선택");
  },
  events: {
    reset() {
      density.value = initialDensity;
    },
  },
});
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }" copy-footer>
    <UIForm v-bind="form">
      <UIFormField label="화면 밀도" name="density">
        <UISelect v-model="density" :options="options" clearable />
      </UIFormField>
      <div class="example-actions example-actions--column-gap-md">
        <UIButton type="submit" size="sm">제출</UIButton>
        <UIFormReset size="sm">초기화</UIFormReset>
      </div>
    </UIForm>
    <template #footer><output><span v-if="submitted">제출한 값 <code>{{ submitted }}</code></span></output></template>
  </PlaygroundExample>
</template>

<style scoped src="../catalog/example-actions.css" />
