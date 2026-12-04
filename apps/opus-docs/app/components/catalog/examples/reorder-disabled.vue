<script setup lang="ts">
import { ref } from "vue";
import Example from "../sources/reorder-disabled.vue";

const locked = ref(true);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISwitch v-model="locked" variant="outline" size="sm" label="순서 잠금" />
    </template>
    <Example v-model:locked="locked" />
  </PlaygroundExample>
</template>
