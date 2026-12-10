<script setup lang="ts">
import { ref } from "vue";
import Example from "../sources/tree-grid-edit.vue";

const owner = ref("민지");
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:owner="owner" />
    <template #footer>
      <output>웹사이트 담당자 {{ owner }}</output>
    </template>
  </PlaygroundExample>
</template>
