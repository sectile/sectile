<script setup lang="ts">
import { ref } from "vue";
import Example from "../sources/popover-mode.vue";

const hover = ref(true);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISwitch v-model="hover" variant="outline" size="sm" label="포인터를 올려 열기" />
    </template>
    <Example :mode="hover ? 'hover' : 'click'" />
  </PlaygroundExample>
</template>
