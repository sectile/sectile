<script setup lang="ts">
import { ref } from "vue";
import Example from "../sources/data-table-reload.vue";

const loaded = ref(false);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:loaded="loaded" />
    <template #footer>
      <output aria-live="polite">{{ loaded ? '사용자 2명' : '표를 불러오는 중' }}</output>
    </template>
  </PlaygroundExample>
</template>
