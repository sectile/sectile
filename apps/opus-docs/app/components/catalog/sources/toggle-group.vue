<script lang="ts">
export const alignments = [
  { value: "left", label: "왼쪽" },
  { value: "center", label: "가운데" },
  { value: "right", label: "오른쪽" },
] as const;
</script>

<script setup lang="ts">
const value = defineModel<string[]>({ default: () => ["left"] });
</script>

<template>
  <UIToggleGroup v-model="value" :options="alignments" label="텍스트 정렬" />
</template>
