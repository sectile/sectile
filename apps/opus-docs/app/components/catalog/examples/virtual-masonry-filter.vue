<script setup lang="ts">
import { ref } from "vue";
import Example, { noteCount } from "../sources/virtual-masonry-filter.vue";

const selected = ref<"검토" | "인터뷰" | "현장 기록">();
const visibleCount = ref(noteCount);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:selected="selected" v-model:visible-count="visibleCount" />
    <template #footer><output aria-live="polite">{{ selected ?? "전체" }} 메모 {{ visibleCount }}개</output></template>
  </PlaygroundExample>
</template>
