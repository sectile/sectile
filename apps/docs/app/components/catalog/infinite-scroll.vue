<script setup lang="ts">
import { ref } from 'vue'
import { createInternalDriveTree, flattenInternalDriveTree } from '~/data/internal-subjects'
import { createInternalPreviewHarness } from '~/utils/internal-preview-harness'
import InfiniteScrollDemo, { type Activity } from './sources/infinite-scroll.vue'

const pageSize = 8

// The drive's files, newest change first, read as the drive's activity log.
const records: readonly Activity[] = flattenInternalDriveTree(createInternalDriveTree())
  .filter(file => file.kind !== '폴더')
  .toSorted((first, second) => second.modifiedAt.localeCompare(first.modifiedAt))
  .map((file, index) => {
    const [, month, day] = file.modifiedAt.slice(0, 10).split('-').map(Number)
    return { id: index + 1, label: `${month}월 ${day}일, ${file.owner} 님이 ${file.name} 파일을 수정했습니다` }
  })
const total = records.length
const initialRecords = records.slice(0, pageSize)
const loaded = ref(initialRecords.length)
const failed = ref(false)

// The preview harness owns the latency and the failure; the first request fails so the retry shows.
const harness = createInternalPreviewHarness<number, readonly Activity[]>(
  offset => records.slice(offset, offset + pageSize),
  { settings: { delayMs: 350 }, empty: () => [] },
)
harness.failNext()

const readPage = (offset: number, signal: AbortSignal) => harness.read(offset, { signal })
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <InfiniteScrollDemo v-model:loaded="loaded" v-model:failed="failed" :initial-records="initialRecords" :total :read-page="readPage" />
    <template #footer>
      <output>{{ failed ? "불러오지 못했습니다. 다시 시도해 주세요." : `${loaded} / ${total}건` }}</output>
    </template>
  </InternalExample>
</template>
