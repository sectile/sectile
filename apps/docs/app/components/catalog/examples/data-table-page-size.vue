<script setup lang="ts">
import { shallowRef } from 'vue'
import { createInternalLibraryTitles } from '~/data/internal-subjects'
import { internalLeafRows } from '~/utils/internal-preview-harness'
import Example, { type VisibleRange } from '../sources/data-table-page-size.vue'

const rows = internalLeafRows(createInternalLibraryTitles(37))

const visibleRange = shallowRef<VisibleRange>()
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:visible-range="visibleRange" :rows />
    <template #footer>
      <output v-if="visibleRange" aria-live="polite">소장 도서 {{ rows.length }}권 중 {{ visibleRange[0] }}에서 {{ visibleRange[1] }}번째 도서 표시</output>
    </template>
  </InternalExample>
</template>
