<script setup lang="ts">
import { ref } from "vue";
import Example from "../sources/popover-panel-width.vue";

const fixedWidth = ref(false);
const submitted = ref("");
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISwitch v-model="fixedWidth" variant="outline" size="sm" label='panel-width="20rem"' />
    </template>
    <Example v-model:submitted="submitted" :panel-width="fixedWidth ? '20rem' : undefined" />
    <template #footer>
      <output>{{ submitted ? `대조 요청 ${submitted}` : "요청 없음" }}</output>
    </template>
  </PlaygroundExample>
</template>
