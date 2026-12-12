<script setup lang="ts">
import { ref } from 'vue'
import { createInternalLibraryTitles } from '~/data/internal-subjects'
import { internalLeafRows } from '~/utils/internal-preview-harness'
import Example from '../sources/data-table-selection.vue'

const rows = internalLeafRows(createInternalLibraryTitles(8))
const selectedCount = ref(0)
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:selected-count="selectedCount" :rows />
    <template #footer>
      <output aria-live="polite">{{ selectedCount }}권 선택</output>
    </template>
  </InternalExample>
</template>
