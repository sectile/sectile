<script setup lang="ts">
import { ref } from "vue";
import Example from "../sources/virtual-masonry-placement.vue";

const sequential = ref(false);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISwitch v-model="sequential" variant="outline" size="sm" label="열을 번갈아 사용" />
    </template>
    <Example v-model:sequential="sequential" />
    <template #footer>
      <output>{{ sequential ? '열을 번갈아 사용' : '가장 짧은 열부터 사용' }}</output>
    </template>
  </PlaygroundExample>
</template>
