<script setup lang="ts">
import { defineComponentHandlers } from "@connextable/ui";
import { ref } from "vue";

const options = [
  { value: "compact", label: "간결하게" },
  { value: "comfortable", label: "여유 있게" },
];
const submitted = ref("");

const selected = ref("compact");
const form = defineComponentHandlers("Form", {
  "onSubmit:form"({ value: values }) {
    submitted.value = String(values.density ?? "");
  },
});
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }" copy-footer>
    <UIForm v-bind="form">
      <UIFormField name="density">
        <UIRadioGroup label="화면 밀도" :options="options" v-model="selected" />
      </UIFormField>
      <div class="example-actions example-actions--column-gap-md">
        <UIButton type="submit" size="sm">제출</UIButton>
      </div>
    </UIForm>
    <template #footer><output><span v-if="submitted">제출한 값 {{ submitted }}</span></output></template>
  </PlaygroundExample>
</template>

<style scoped src="../catalog/example-actions.css" />
