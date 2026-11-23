<script setup lang="ts">
import { UICheckboxGroup, UIForm, UIFormField, UIFormSubmit, type UIFormSubmitEvent } from "@connextable/ui";
import { ref } from "vue";

const channels = ["메일", "문자", "앱"];
const result = ref<string[]>([]);

function submit({ values }: UIFormSubmitEvent) {
  const { channels } = values;
  result.value = Array.isArray(channels) ? channels.map(String) : [channels].filter(value => typeof value === "string");
}
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }" copy-footer>
    <UIForm @submit="submit">
      <UIFormField label="알림 채널" name="channels">
        <UICheckboxGroup :items="channels" />
      </UIFormField>
      <div class="example-actions example-actions--column-gap-md"><UIFormSubmit>제출</UIFormSubmit></div>
    </UIForm>
    <template #footer><output>{{ result.join(", ") }}</output></template>
  </PlaygroundExample>
</template>

<style scoped src="../example-actions.css" />
