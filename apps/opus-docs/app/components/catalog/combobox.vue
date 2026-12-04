<script setup lang="ts">
import { ref } from "vue";
import Example, { environments } from "./sources/combobox.vue";

const environment = ref<string | null>("production");
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model="environment" />
    <template #footer>
      <output>{{ environments.find(item => item.id === environment)?.label ?? "선택 없음" }}</output>
    </template>
  </PlaygroundExample>
</template>
