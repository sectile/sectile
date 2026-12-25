<script lang="ts">
export interface Book {
  readonly id: string
  readonly title: string
  readonly author: string
}

/** The API of the library: it names the next page by a cursor and does not count. */
export type ReadBooks = (after: string | null, options: { readonly signal: AbortSignal }) => Promise<{ readonly books: readonly Book[], readonly next: string | null }>
</script>

<script setup lang="ts">
import { useDataSource } from '@sectile/opus'
import { computed, onMounted } from 'vue'

const { readBooks } = defineProps<{ readBooks: ReadBooks }>()

// The cursor of each page read so far, which is how the list goes back.
const cursors: (string | null)[] = [null]

const books = useDataSource({
  async read(page: number, { signal }) {
    const answer = await readBooks(cursors[page - 1] ?? null, { signal })
    cursors[page] = answer.next
    return answer
  },
})
onMounted(() => { void books.request(1) })

const status = computed(() => books.snapshot.value.status)
// The page moves on when its books arrive; until then the pressed button shows the wait.
const shown = computed(() => books.snapshot.value.data)
</script>

<template>
  <ul class="books" :aria-busy="status === 'pending'">
    <li v-for="book in shown?.result.books" :key="book.id">{{ book.title }}, {{ book.author }}</li>
  </ul>
  <div class="controls">
    <UICursorPagination
      :model-value="shown?.query ?? 1"
      :has-previous="(shown?.query ?? 1) > 1"
      :has-next="shown?.result.next != null"
      :loading="status === 'pending'"
      label="새로 들어온 도서 페이지"
      @update:model-value="page => books.request(page)"
    />
    <UIButton v-if="status === 'failed'" size="sm" variant="outline" @click="books.retry()">불러오지 못했습니다. 다시 시도</UIButton>
  </div>
</template>

<style scoped>
.books {
  display: grid;
  align-content: start;
  gap: var(--opus-space-xs);
  min-block-size: 9rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--opus-space-sm);
  margin-block-start: var(--opus-space-sm);
}
</style>
