<script setup lang="ts">
import { ref } from "vue";
import Example, { original } from "../sources/menu-unavailable.vue";

const title = ref(original);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:title="title" />
    <template #footer>
      <output>미리보기 제목 {{ title }}</output>
    </template>
  </PlaygroundExample>
</template>
