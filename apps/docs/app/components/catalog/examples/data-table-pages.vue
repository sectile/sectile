<script setup lang="ts">
import { createTabularSource } from '@sectile/opus'
import { computed, ref } from 'vue'
import { createInternalLibraryTitles } from '~/data/internal-subjects'
import { createInternalPreviewHarness, internalLeafRows, internalPreviewAccess } from '~/utils/internal-preview-harness'
import { internalTabularStatusLabels, type InternalTabularStatus } from '~/utils/internal-tabular-status'
import Example, { number, type PageReport } from '../sources/data-table-pages.vue'

const rows = internalLeafRows(createInternalLibraryTitles(47))

// A server that counts, and one that only names the cursors of the neighbors.
const counts = ref(true)
const harness = createInternalPreviewHarness((request: Parameters<typeof internalPreviewAccess>[1]) =>
  internalPreviewAccess(rows, request, counts.value ? {} : { total: 'unknown', cursors: true }), { settings: { delayMs: 600 } })
const source = createTabularSource({
  columns: [{ id: 'callNumber' }, { id: 'title' }, { id: 'loanCount' }],
  source: { read: harness.read },
})

const report = ref<PageReport>()
const status = ref<InternalTabularStatus>('not-loaded')

const place = computed(() => {
  if (!report.value) return '아직 페이지 없음'
  const { page, pageCount, ended } = report.value
  return `${number.format(page)}페이지, ${ended ? `모두 ${number.format(pageCount)}페이지` : `지금까지 ${number.format(pageCount)}페이지를 확인함`}`
})
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISwitch v-model="counts" label="서버가 전체 권수를 알려 줌" size="sm" />
      <InternalPreviewControls :harness />
    </template>
    <Example :key="String(counts)" v-model:report="report" v-model:status="status" :source />
    <template #footer>
      <output aria-live="polite">{{ place }}. {{ internalTabularStatusLabels[status] }}</output>
    </template>
  </InternalExample>
</template>
