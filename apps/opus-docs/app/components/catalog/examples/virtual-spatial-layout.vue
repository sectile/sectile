<script setup lang="ts">
import { ref } from "vue";
import Example, { stationCount } from "../sources/virtual-spatial-layout.vue";

const compact = ref(false);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISwitch v-model="compact" variant="outline" size="sm" label="4열로 배치" />
    </template>
    <Example v-model:compact="compact" />
    <template #footer>
      <output>{{ compact ? '4열 배치' : '8열 배치' }} (구역 {{ stationCount }}개)</output>
    </template>
  </PlaygroundExample>
</template>
