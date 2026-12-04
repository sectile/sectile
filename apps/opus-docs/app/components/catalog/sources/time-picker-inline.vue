<script setup lang="ts">
import { defineFormHandlers, type TimeValue } from "@connextable/ui";
import { ref } from "vue";

const time = ref<TimeValue | null>(null);

const submitted = defineModel<string>("submitted", { default: "" });

const { bindings: form } = defineFormHandlers({
  submit({ value: values }) {
    submitted.value = String(values.arrival ?? "");
  },
});
</script>

<template>
  <UIForm v-bind="form">
    <UIFormField name="arrival" label="도착 시간" label-mode="labelledby" required>
      <UITimeField picker v-model="time" inline />
    </UIFormField>
    <div class="example-actions example-actions--column-gap-md"><UIFormSubmit>시간 확정</UIFormSubmit></div>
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
