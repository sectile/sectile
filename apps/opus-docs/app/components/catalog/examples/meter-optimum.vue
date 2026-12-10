<script setup lang="ts">
import { ref } from "vue";
import Example from "../sources/meter-optimum.vue";

const outsideOptimum = ref(false);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISwitch v-model="outsideOptimum" variant="outline" size="sm" label="권장 범위 밖 측정값" />
    </template>
    <Example v-model:outside-optimum="outsideOptimum" />
  </PlaygroundExample>
</template>
