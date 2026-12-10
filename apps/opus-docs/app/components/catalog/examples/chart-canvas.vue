<script setup lang="ts">
import { shallowRef } from "vue";
import Example, { views } from "../sources/chart-canvas.vue";

const bitmapSizes = shallowRef<Partial<Record<number, string>>>({});
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }" wide>
    <Example v-model:bitmap-sizes="bitmapSizes" />
    <template #footer>
      <template v-for="view in views" :key="view.scale">
        <output v-if="bitmapSizes[view.scale]" aria-live="off">{{ view.label }} {{ bitmapSizes[view.scale] }}</output>
      </template>
    </template>
  </PlaygroundExample>
</template>
