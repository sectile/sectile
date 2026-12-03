<script setup lang="ts">
import { defineComponentHandlers, type TimeValue } from "@connextable/ui";
import { ref } from "vue";

const time = ref<TimeValue | null>(null);
const submitted = ref("");
const form = defineComponentHandlers("Form", {
  "onSubmit:form"({ value: values }) {
    submitted.value = String(values.arrival ?? "");
  },
});
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }" copy-footer>
    <UIForm v-bind="form">
      <UIFormField name="arrival" label="도착 시간" label-mode="labelledby" required>
        <UITimeField picker v-model="time" inline />
      </UIFormField>
      <div class="example-actions example-actions--column-gap-md"><UIFormSubmit>시간 확정</UIFormSubmit></div>
    </UIForm>
    <template #footer><output>{{ submitted }}</output></template>
  </PlaygroundExample>
</template>

<style scoped src="../example-actions.css" />
