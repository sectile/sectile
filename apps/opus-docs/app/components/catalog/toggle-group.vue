<script setup lang="ts">
import { ref } from "vue";
import Example, { alignments } from "./sources/toggle-group.vue";

const value = ref(["left"]);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model="value" />
    <template #footer>
      <output>{{ alignments.filter(option => value.includes(option.value)).map(option => option.label).join(", ") || "선택 없음" }}</output>
    </template>
  </PlaygroundExample>
</template>
