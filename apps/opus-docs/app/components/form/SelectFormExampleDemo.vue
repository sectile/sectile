<script setup lang="ts">
import { defineFormHandlers } from "@connextable/ui";
import { ref } from "vue";

const options = [
  { value: "spacious", label: "여백 넓게" },
  { value: "standard", label: "기본" },
  { value: "compact", label: "촘촘하게" },
];

const submitted = defineModel<string>("submitted", { default: "" });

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
  <UIForm v-bind="form">
    <UIFormField label="화면 밀도" name="density" description="항목 사이의 간격을 고릅니다.">
      <UISelect v-model="density" :options="options" clearable />
    </UIFormField>
    <div class="example-actions example-actions--column-gap-md">
      <UIButton type="submit" size="sm">제출</UIButton>
      <UIFormReset size="sm">초기화</UIFormReset>
    </div>
  </UIForm>
</template>

<style scoped>
.example-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: var(--ui-space-sm);
}

.example-actions--column-gap-md {
  column-gap: var(--ui-space-md);
}
</style>
