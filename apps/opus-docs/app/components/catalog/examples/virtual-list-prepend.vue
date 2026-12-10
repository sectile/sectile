<script setup lang="ts">
import { ref } from "vue";
import Example from "../sources/virtual-list-prepend.vue";

const olderCount = ref(0);

const firstVisible = ref<string | number>();
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:older-count="olderCount" v-model:first-visible="firstVisible" />
    <template #footer>
      <output aria-live="off">화면 첫 항목 {{ firstVisible ?? "준비 중" }}, 앞에서 추가한 기록 {{ olderCount }}개</output>
    </template>
  </PlaygroundExample>
</template>
