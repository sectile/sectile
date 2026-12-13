<script setup lang="ts">
import { ref } from 'vue'
import { createInternalLibraryTitles, internalLibraryColumns } from '~/data/internal-subjects'
import { createInternalPreviewHarness } from '~/utils/internal-preview-harness'
import { createInternalFlatView, internalEmptyView } from '~/utils/internal-subject-resolver'
import { internalTabularStatusLabels, type InternalTabularStatus } from '~/utils/internal-tabular-status'
import Example from '../sources/data-table-search.vue'

const titles = createInternalLibraryTitles()
const { resolve, initialView } = createInternalFlatView(titles, internalLibraryColumns, {
  visible: ['callNumber', 'title', 'author', 'category'],
  access: { kind: 'page', page: 1, itemsPerPage: 8, cursor: null },
})

// The harness is the library's server: it answers each search after its response time, fails or finds none.
const harness = createInternalPreviewHarness(resolve, { settings: { delayMs: 600 }, empty: internalEmptyView })

const search = ref('')
const enabled = ref(true)
const matching = ref<number>()
const status = ref<InternalTabularStatus>('not-loaded')
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISearchField v-model="search" label="도서 검색" size="sm" placeholder="도서명이나 저자" />
      <UISwitch v-model="enabled" label="검색 적용" size="sm" variant="outline" />
      <InternalPreviewControls :harness />
    </template>
    <Example v-model:matching="matching" v-model:status="status" :source="harness.read" :initial-view :search :enabled />
    <template #footer>
      <output aria-live="polite">{{ status === 'ready' && matching !== undefined ? (search.trim() && enabled ? `${titles.length.toLocaleString('ko-KR')}권 중 ${matching.toLocaleString('ko-KR')}권이 검색어와 맞습니다` : `${titles.length.toLocaleString('ko-KR')}권 모두 표시합니다`) : internalTabularStatusLabels[status] }}</output>
    </template>
  </InternalExample>
</template>
