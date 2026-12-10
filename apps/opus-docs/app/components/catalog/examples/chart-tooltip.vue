<script setup lang="ts">
import { computed, ref } from "vue";
import Example, { tooltipModes } from "../sources/chart-tooltip.vue";

const selected = ref<string | null>("default");
const mode = computed(() => tooltipModes.find(value => value === selected.value) ?? "default");
const options = [
  { value: "default", label: "기본 툴팁" },
  { value: "custom", label: "맞춤 툴팁" },
  { value: "hidden", label: "툴팁 끄기" },
];
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISelect v-model="selected" label="툴팁 표시 방식" size="sm" variant="outline" :options />
    </template>
    <Example :mode />
  </PlaygroundExample>
</template>
