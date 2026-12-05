<script setup lang="ts">
import { ref } from "vue";
import Example from "../sources/sheet-width.vue";

const block = ref(true);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISwitch v-model="block" variant="outline" size="sm" label="화면 너비 채우기" />
    </template>
    <Example v-model:block="block" />
  </PlaygroundExample>
</template>
