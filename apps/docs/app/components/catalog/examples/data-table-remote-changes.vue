<script setup lang="ts">
import type { RemoteTableAnswer, RemoteTableRequest } from '@sectile/opus'
import { computed, ref } from 'vue'
import type { InternalLibraryTitle } from '~/data/internal-subject-library'
import { createInternalLibraryTitles, internalLibraryColumns } from '~/data/internal-subjects'
import { createInternalPreviewHarness } from '~/utils/internal-preview-harness'
import { internalRemotePage } from '~/utils/internal-remote-page'
import Example from '../sources/data-table-remote-changes.vue'

// The records the service keeps; a save replaces them, and the next read answers with the new ones.
let titles: readonly InternalLibraryTitle[] = createInternalLibraryTitles(90)
const held = ref(0)
const failed = ref(false)

const pages = createInternalPreviewHarness((request: RemoteTableRequest): RemoteTableAnswer => {
  const { items, total } = internalRemotePage(titles, internalLibraryColumns, request)
  return { total, rows: items.map(({ id, title, branch, status }) => ({ id, cells: { title, branch, status } })) }
}, { settings: { delayMs: 400 } })

const saves = createInternalPreviewHarness((ids: readonly string[]) => {
  titles = titles.map(title => ids.includes(title.id) ? { ...title, status: '정리 중' as const } : title)
  held.value += ids.length
}, { settings: { delayMs: 600 } })

const outcome = computed(() => failed.value ? '바꾸지 못했습니다. 선택은 그대로 두었습니다' : `정리 중으로 바꾼 도서 ${held.value}권`)
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <InternalPreviewControls :harness="saves" />
    </template>
    <Example v-model:failed="failed" :source="pages" :hold-books="ids => saves.read(ids)" />
    <template #footer>
      <output aria-live="polite">{{ outcome }}</output>
    </template>
  </InternalExample>
</template>
