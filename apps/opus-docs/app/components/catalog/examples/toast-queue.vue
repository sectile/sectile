<script setup lang="ts">
import { ref } from "vue";
import Example from "../sources/toast-queue.vue";

const expand = ref(false);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISwitch v-model="expand" variant="outline" size="sm" label="항상 펼치기" />
    </template>
    <Example v-model:expand="expand" />
  </PlaygroundExample>
</template>
