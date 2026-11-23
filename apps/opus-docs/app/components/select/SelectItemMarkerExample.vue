<script setup lang="ts">
import { UISelect } from "@connextable/ui";
import { ref } from "vue";

const options = [
  { value: "review", label: "검토 중", color: "var(--ui-color-warning)" },
  { value: "ready", label: "준비 완료", color: "var(--ui-color-success)" },
];

const selected = ref<string | null>("review");
const colorFor = (value: string) => options.find(option => option.value === value)?.color;
</script>

<template>
  <UISelect :options="options" label="상태" v-model="selected">
    <template #option-leading="{ option }">
      <span class="status-dot" :style="{ backgroundColor: colorFor(option.value) }"></span>
    </template>
  </UISelect>
</template>

<style scoped>
.status-dot {
  display: block;
  inline-size: 0.625rem;
  block-size: 0.625rem;
  border-radius: 50%;
}
</style>
