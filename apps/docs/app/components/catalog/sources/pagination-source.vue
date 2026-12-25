<script lang="ts">
export interface Book {
  readonly id: string
  readonly title: string
  readonly author: string
}

/** The API of the library: it names the next page by a cursor and does not count. */
export type ReadBooks = (
  request: { readonly category: string, readonly after: string | null, readonly limit: number },
  options: { readonly signal: AbortSignal },
) => Promise<{ readonly books: readonly Book[], readonly next: string | null }>

const categories = ['문학', '역사', '예술'].map(value => ({ value, label: value }))
</script>

<script setup lang="ts">
import { usePagedSource } from '@sectile/opus'
import { ref } from 'vue'

const { readBooks } = defineProps<{ readBooks: ReadBooks }>()

const category = ref('문학')

// An API that counts answers `total` in place of `nextCursor`, and reads `page` in place of `cursor`.
const { content, pagination } = usePagedSource({
  async read({ query, cursor, itemsPerPage }, { signal }) {
    const { books, next } = await readBooks({ category: query, after: cursor, limit: itemsPerPage }, { signal })
    return { items: books, nextCursor: next }
  },
}, { query: category, itemsPerPage: 5 })
</script>

<template>
  <UIRadioGroup v-model="category" :options="categories" orientation="horizontal" aria-label="분류" />
  <UIAsyncContent class="books" :state="content">
    <template #default="{ data }">
      <ul>
        <li v-for="book in data" :key="book.id">{{ book.title }}, {{ book.author }}</li>
      </ul>
    </template>
  </UIAsyncContent>
  <UIPagination v-bind="pagination" label="도서 페이지" />
</template>

<style scoped>
.books { min-block-size: 9rem; }

ul {
  display: grid;
  align-content: start;
  gap: var(--opus-space-xs);
  margin: 0;
  padding: 0;
  list-style: none;
}
</style>
