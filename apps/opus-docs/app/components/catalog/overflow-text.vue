<script setup lang="ts">
import { computed, ref } from "vue";
import Example, { nodes } from "./sources/overflow-text.vue";

const selection = ref<readonly string[]>(["orders"]);

const selectedFile = computed(() => nodes.find(node => node.id === selection.value[0])?.label);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:selection="selection" />
    <template v-if="selectedFile" #footer><output>{{ selectedFile }}</output></template>
  </PlaygroundExample>
</template>
