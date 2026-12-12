<script setup lang="ts">
import { shallowRef } from 'vue'
import Example, { total, type VisibleRange } from '../sources/data-table-page-size.vue'

const visibleRange = shallowRef<VisibleRange>()


</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:visible-range="visibleRange" />
    <template #footer v-if="visibleRange">
        <output aria-live="polite">신착 도서 {{ total }}권 중 {{ visibleRange[0] }}–{{ visibleRange[1] }}번 표시</output>
      </template>
  </InternalExample>
</template>
