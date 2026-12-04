<script setup lang="ts">
import { ref } from "vue";
import Example from "../sources/listbox-multiple.vue";

const selected = ref<string | readonly string[]>([]);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:selected="selected" />
    <template #footer>
      <output>선택 {{ (typeof selected === "string" ? selected : selected.join(", ")) || "없음" }}</output>
    </template>
  </PlaygroundExample>
</template>
