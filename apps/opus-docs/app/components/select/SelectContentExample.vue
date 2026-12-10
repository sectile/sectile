<script setup lang="ts">
import { ref } from "vue";
import Example from "./SelectContentExampleDemo.vue";
import source from "./SelectContentExampleDemo.vue?example-code&raw";

const matchTrigger = ref(false);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }" :source="source">
    <template #header>
      <UISwitch v-model="matchTrigger" variant="outline" size="sm" label="트리거와 같은 폭" />
    </template>
    <Example v-model:match-trigger="matchTrigger" />
  </PlaygroundExample>
</template>
