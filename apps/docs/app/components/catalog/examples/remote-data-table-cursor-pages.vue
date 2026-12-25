<script setup lang="ts">
import { computed } from 'vue'
import { createInternalLibraryTitles } from '~/data/internal-subjects'
import { createInternalPreviewHarness } from '~/utils/internal-preview-harness'
import Example, { type Book } from '../sources/remote-data-table-cursor-pages.vue'

const books: readonly Book[] = createInternalLibraryTitles(33).map(({ id, callNumber, title, branch }) => ({ id, callNumber, title, branch }))

// A cursor names the last book of the page it follows, as a service that reads an index would.
const harness = createInternalPreviewHarness(({ after, limit }: { readonly after: string | null, readonly limit: number }) => {
  const start = after === null ? 0 : books.findIndex(book => book.id === after) + 1
  const page = books.slice(start, start + limit)
  return { books: page, next: start + limit < books.length ? page.at(-1)!.id : null }
}, { settings: { delayMs: 600 }, empty: () => ({ books: [], next: null }) })

const status = computed(() => {
  const { active, succeeded, failed } = harness.counts
  if (active > 0) return '불러오는 중입니다'
  return `응답 ${succeeded}번, 실패 ${failed}번. 전체 권수는 모릅니다`
})
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <InternalPreviewControls :harness />
    </template>
    <Example :read-books="harness.read" />
    <template #footer>
      <output aria-live="polite">{{ status }}</output>
    </template>
  </InternalExample>
</template>
