<script setup lang="ts">
import { ref } from "vue";

const locked = ref(true);
const steps = ref<readonly string[]>(["준비", "검토", "승인"]);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISwitch v-model="locked" variant="outline" size="sm" label="순서 잠금" />
    </template>
    <UISequenceReorder v-model:items="steps" :disabled="locked" label="검토 절차" keyboard-mode="preview"
      v-slot="{ interaction, getPreviewState }">
      <UIReorderGroup framed as="ol" :interaction="interaction" :get-preview-state="getPreviewState">
        <UISequenceReorderItem v-for="step in steps" :key="step" :value="step" as="li">{{ step }}</UISequenceReorderItem>
      </UIReorderGroup>
      <UIReorderFeedback :interaction="interaction" />
    </UISequenceReorder>
  </PlaygroundExample>
</template>
