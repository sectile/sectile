<script setup lang="ts">
import { ref } from 'vue'
import { createInternalLibraryTitles } from '~/data/internal-subjects'
import { internalLeafRows } from '~/utils/internal-preview-harness'
import Example, { type SelectionReport } from '../sources/data-table-bulk-selection.vue'

const rows = internalLeafRows(createInternalLibraryTitles(12))
const report = ref<SelectionReport>({ allMatching: false, count: 0 })
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:report="report" :rows />
    <template #footer>
      <output aria-live="polite">{{ report.allMatching ? `이 범위의 도서 ${report.count}권을 모두 선택했습니다` : `${report.count}권을 선택했습니다` }}</output>
    </template>
  </InternalExample>
</template>
