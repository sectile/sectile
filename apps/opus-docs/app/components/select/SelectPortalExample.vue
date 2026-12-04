<script setup lang="ts">
import { ref } from "vue";
import Example from "./SelectPortalExampleDemo.vue";
import source from "./SelectPortalExampleDemo.vue?example-code&raw";

const portal = ref(true);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }" :source="source">
    <template #header>
      <UISwitch v-model="portal" variant="outline" size="sm" label="페이지 포털 사용" />
    </template>
    <Example v-model:portal="portal" />
  </PlaygroundExample>
</template>
