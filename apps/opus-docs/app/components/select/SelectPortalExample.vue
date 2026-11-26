<script setup lang="ts">
import { ref } from "vue";

const options = [
  { value: "compact", label: "촘촘하게" },
  { value: "comfortable", label: "여백 넓게" },
];

const selected = ref<string | null>("compact");
const portal = ref(true);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISwitch v-model="portal" variant="outline" size="sm" label="페이지 포털 사용" />
    </template>
    <div class="select-portal-example">
      <UISelect v-model="selected" label="목록 여백" :options="options" :portal="portal" />
    </div>
  </PlaygroundExample>
</template>

<style scoped>
.select-portal-example {
  contain: paint;
  padding: var(--ui-space-md);
  border: 1px dashed var(--ui-color-border);
  border-radius: var(--ui-control-radius);
}
</style>
