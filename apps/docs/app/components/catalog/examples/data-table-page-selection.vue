<script setup lang="ts">
import { ref } from 'vue'
import { createInternalLibraryTitles } from '~/data/internal-subjects'
import { internalLeafRows } from '~/utils/internal-preview-harness'
import Example, { type SelectionReport } from '../sources/data-table-page-selection.vue'

const rows = internalLeafRows(createInternalLibraryTitles(23))
const report = ref<SelectionReport>({ allMatching: false, count: 0 })
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:report="report" :rows />
    <template #footer>
      <output aria-live="polite">{{ report.allMatching ? `일치하는 도서 ${report.count}권을 모두 선택했습니다` : `${report.count}권을 선택했습니다. 다른 페이지에서 고른 도서도 유지됩니다` }}</output>
    </template>
  </InternalExample>
</template>
