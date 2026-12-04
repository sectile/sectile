<script setup lang="ts">
import { ref } from "vue";
import Example, { counts, revised, targets } from "../sources/chart-combination-update.vue";

const updated = ref(false);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISwitch v-model="updated" variant="outline" size="sm" label="확정 실적" />
    </template>
    <Example :updated />
    <template #footer>
      <output>{{ updated ? "확정 실적" : "잠정 실적" }} (9월 {{ (updated ? revised : counts).at(-1) }}건, 목표 {{ targets.at(-1)?.value }}건)</output>
    </template>
  </PlaygroundExample>
</template>
