<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import { createInternalLibraryTitles } from '~/data/internal-subjects'
import { createInternalPreviewHarness } from '~/utils/internal-preview-harness'
import Example, { type Book, type BookRange, type RangeStatus } from '../sources/virtual-list-range-source.vue'

const total = 10_000
const titles = createInternalLibraryTitles(total)

// The harness is the library's server: it answers each range after its response time or fails it.
const harness = createInternalPreviewHarness<BookRange, readonly Book[]>(
  ({ start, count }) => titles.slice(start, start + count).map(({ title, author }) => ({ title, author })),
  { settings: { delayMs: 600 } },
)
const readBooks = (range: BookRange, signal: AbortSignal) => harness.read(range, { signal })

const cache = shallowRef<ReadonlyMap<number, Book>>(new Map())
const status = shallowRef<RangeStatus>('idle')

const number = new Intl.NumberFormat('ko-KR')
const summary = computed(() => {
  if (status.value === 'failed') return '보이는 범위 일부를 받지 못했습니다. 다시 요청할 수 있습니다.'
  if (status.value === 'loading') return cache.value.size ? `${number.format(cache.value.size)}권을 받아 두었고, 보이는 범위를 불러오는 중입니다.` : '보이는 범위를 불러오는 중입니다.'
  return `${number.format(cache.value.size)}권을 받아 두었습니다.`
})
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <!-- An empty range would leave its rows without books, so the empty answer stays off. -->
      <InternalPreviewControls :harness :empty="false" />
    </template>
    <Example v-model:cache="cache" v-model:status="status" :total :read-books="readBooks" />
    <template #footer>
      <!-- Every scroll loads ranges, so the summary stays silent and only a failure is announced. -->
      <output aria-live="off">{{ summary }}</output>
      <span role="status" class="range-announcement">{{ status === 'failed' ? '보이는 범위 일부를 받지 못했습니다.' : '' }}</span>
    </template>
  </InternalExample>
</template>

<style scoped>
.range-announcement {
  position: absolute;
  inline-size: 1px;
  block-size: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
</style>
