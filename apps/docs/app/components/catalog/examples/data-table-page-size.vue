<script setup lang="ts">
import { ref, shallowRef } from 'vue'
import { createInternalLibraryTitles } from '~/data/internal-subjects'
import { internalLeafRows } from '~/utils/internal-preview-harness'
import Example, { type VisibleRange } from '../sources/data-table-page-size.vue'

const rows = internalLeafRows(createInternalLibraryTitles(37))
const sizes = [4, 8, 12].map(size => ({ value: String(size), label: `${size}행` }))

const size = ref('4')
const visibleRange = shallowRef<VisibleRange>()
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <InternalExampleControl v-slot="{ labelId }" label="페이지당 행">
        <UISelect v-model="size" :options="sizes" :aria-labelledby="labelId" size="sm" />
      </InternalExampleControl>
    </template>
    <Example v-model:visible-range="visibleRange" :rows :page-size="Number(size)" />
    <template #footer>
      <output v-if="visibleRange" aria-live="polite">소장 도서 {{ rows.length }}권 중 {{ visibleRange[0] }}에서 {{ visibleRange[1] }}번째 도서 표시</output>
    </template>
  </InternalExample>
</template>
