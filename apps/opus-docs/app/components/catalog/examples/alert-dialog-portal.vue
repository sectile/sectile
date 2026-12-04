<script setup lang="ts">
import { ref } from "vue";
import Example from "../sources/alert-dialog-portal.vue";

const portal = ref(true);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISwitch v-model="portal" variant="outline" size="sm" label="페이지 포털 사용" />
    </template>
    <Example v-model:portal="portal" />
  </PlaygroundExample>
</template>
