<script setup lang="ts">
import { ref } from "vue";
import Example from "../sources/data-grid-validated-edit.vue";

const message = ref("수량 옆 편집 버튼을 누르세요.");
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:message="message" />
    <template #footer>
      <output aria-live="polite">{{ message }}</output>
    </template>
  </PlaygroundExample>
</template>
