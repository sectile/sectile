<script setup lang="ts">
import { ref } from "vue";
import Example, { initialNodes } from "../sources/reorder-grid.vue";

const nodes = ref<typeof initialNodes>([...initialNodes]);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:nodes="nodes" />
    <template #footer>
      <output>앨범 대표 사진 <strong>{{ nodes.find(node => node.parentID === "album")?.id }}</strong></output>
    </template>
  </PlaygroundExample>
</template>
