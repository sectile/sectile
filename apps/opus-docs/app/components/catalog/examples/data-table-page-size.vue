<script setup lang="ts">
import { shallowRef } from "vue";
import Example, { total, type VisibleRange } from "../sources/data-table-page-size.vue";

const visibleRange = shallowRef<VisibleRange>();


</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:visible-range="visibleRange" />
    <template #footer v-if="visibleRange">
        <output aria-live="polite">전체 {{ total }}건 중 {{ visibleRange[0] }}–{{ visibleRange[1] }}번 표시</output>
      </template>
  </PlaygroundExample>
</template>
