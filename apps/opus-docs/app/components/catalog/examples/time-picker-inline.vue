<script setup lang="ts">
import { UIForm, UIFormField, UIFormSubmit, UITimePicker, type UITimeValue } from "@connextable/ui";
import { ref } from "vue";

const time = ref<UITimeValue | null>(null);
const submitted = ref("");
</script>

<template>
  <UIForm @submit="({ values }) => { submitted = String(values.arrival ?? '') }">
    <UIFormField name="arrival" label="도착 시간" label-mode="labelledby" required>
      <UITimePicker v-model="time" inline clearable />
    </UIFormField>
    <div class="example-actions example-actions--column-gap-md"><UIFormSubmit>시간 확정</UIFormSubmit></div>
    <template #output>{{ submitted }}</template>
  </UIForm>
</template>

<style scoped src="../example-actions.css" />
