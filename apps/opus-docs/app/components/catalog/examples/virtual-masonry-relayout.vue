<script setup lang="ts">
import { ref } from "vue";
import Example from "../sources/virtual-masonry-relayout.vue";

const compact = ref(false);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }" :preview-inline-size="`calc(${compact ? '15rem' : '31rem'} + 2 * var(--ui-space-md))`" wide>
    <template #header>
      <UISwitch v-model="compact" variant="outline" size="sm" label="좁은 너비" />
    </template>
    <Example />
    <template #footer>
      <output>{{ compact ? "좁은 뷰포트" : "넓은 뷰포트" }}</output>
    </template>
  </PlaygroundExample>
</template>
