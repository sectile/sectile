<script setup lang="ts">
import { computed } from 'vue'
import { createInternalLibraryTitles } from '~/data/internal-subjects'
import { createInternalPreviewHarness } from '~/utils/internal-preview-harness'
import Example, { type ReadBooks } from '../sources/pagination-source.vue'

const titles = createInternalLibraryTitles(240)

// A cursor names the last book of the page it follows, as a service that reads an index would.
const harness = createInternalPreviewHarness(({ category, after, limit }: Parameters<ReadBooks>[0]) => {
  const books = titles.filter(title => title.category === category)
  const start = after === null ? 0 : books.findIndex(book => book.id === after) + 1
  const page = books.slice(start, start + limit).map(({ id, title, author }) => ({ id, title, author }))
  return { books: page, next: start + limit < books.length ? page.at(-1)!.id : null }
}, { settings: { delayMs: 600 }, empty: () => ({ books: [], next: null }) })

const status = computed(() => harness.counts.active > 0 ? '불러오는 중입니다' : `응답 ${harness.counts.succeeded}번, 실패 ${harness.counts.failed}번`)
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }" preview-inline-size="26rem">
    <template #header>
      <InternalPreviewControls :harness />
    </template>
    <Example :read-books="harness.read" />
    <template #footer>
      <output aria-live="polite">{{ status }}</output>
    </template>
  </InternalExample>
</template>
