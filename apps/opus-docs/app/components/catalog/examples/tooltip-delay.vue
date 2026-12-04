<script setup lang="ts">
import { ref } from "vue";
import Example from "../sources/tooltip-delay.vue";

const grouped = ref(true);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISwitch v-model="grouped" variant="outline" size="sm" label="도구 사이 대기 생략" />
    </template>
    <Example v-model:grouped="grouped" />
  </PlaygroundExample>
</template>
