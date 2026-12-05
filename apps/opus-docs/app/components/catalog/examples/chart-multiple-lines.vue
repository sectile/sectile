<script setup lang="ts">
import { computed, ref } from "vue";
import Example from "../sources/chart-multiple-lines.vue";

const mode = ref<string | null>("shared");
const modes = [
  { value: "shared", label: "같은 X값 묶기" },
  { value: "datum", label: "개별 항목" },
  { value: "hidden", label: "툴팁 숨김" },
];
const tooltip = computed(() => {
  if (mode.value === "datum") return true;
  if (mode.value === "hidden") return false;
  return "shared";
});
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISelect v-model="mode" label="툴팁 표시 방식" size="sm" variant="outline" :options="modes" />
    </template>
    <Example :tooltip />
  </PlaygroundExample>
</template>
