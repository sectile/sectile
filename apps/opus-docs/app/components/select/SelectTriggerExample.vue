<script setup lang="ts">
import { ref } from "vue";
import Example from "./SelectTriggerExampleDemo.vue";
import source from "./SelectTriggerExampleDemo.vue?example-code&raw";

const soft = ref(false);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }" :source="source">
    <template #header>
      <UISwitch v-model="soft" variant="outline" size="sm" label="채워진 배경" />
    </template>
    <Example v-model:soft="soft" />
  </PlaygroundExample>
</template>
