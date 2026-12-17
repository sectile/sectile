<script lang="ts">
export interface Book {
  readonly title: string
  readonly author: string
}

export interface BookRange {
  /** The position of the first book, counted from 0. */
  readonly start: number
  readonly count: number
}

export type RangeStatus = 'idle' | 'loading' | 'failed'
</script>

<script setup lang="ts">
import { defineComponentHandlers, useActionBinding } from '@sectile/opus'
import { computed, onScopeDispose, shallowRef, useTemplateRef } from 'vue'

// `readBooks` answers one range of the catalog; the list asks only for the ranges it shows.
const { total, readBooks } = defineProps<{
  total: number
  readBooks: (range: BookRange, signal: AbortSignal) => Promise<readonly Book[]>
}>()

const pageSize = 50

const number = new Intl.NumberFormat('ko-KR')

const ids = computed(() => Array.from({ length: total }, (_, index) => index + 1))

const target = computed(() => Math.max(1, total - 999))

// The books received so far, by their position counted from 1.
const cache = defineModel<ReadonlyMap<number, Book>>('cache', { default: () => new Map() })

const status = defineModel<RangeStatus>('status', { default: 'idle' })

const pending = new Map<number, AbortController>()

const failed = shallowRef<ReadonlySet<number>>(new Set())

const list = useTemplateRef('list')

// The ranges the list shows now; the status speaks only for them, not for ranges scrolled away.
let visiblePages: readonly number[] = []

const pageOf = (id: number) => Math.floor((id - 1) / pageSize)

// True from a retry until its ranges arrive or fail again; the retry button shows it as its own work.
const retrying = shallowRef(false)

function report() {
  status.value = visiblePages.some(page => pending.has(page)) ? 'loading'
    : visiblePages.some(page => failed.value.has(page)) ? 'failed' : 'idle'
  if (status.value !== 'loading') retrying.value = false
}

async function loadPage(page: number) {
  const start = page * pageSize
  const controller = new AbortController()
  pending.set(page, controller)
  if (failed.value.has(page)) failed.value = new Set([...failed.value].filter(other => other !== page))
  report()
  try {
    const books = await readBooks({ start, count: Math.min(pageSize, total - start) }, controller.signal)
    const next = new Map(cache.value)
    books.forEach((book, offset) => next.set(start + offset + 1, book))
    cache.value = next
  } catch {
    // A failed range stays empty until the reader asks for it again.
    if (!controller.signal.aborted) failed.value = new Set(failed.value).add(page)
  } finally {
    pending.delete(page)
    report()
  }
}

function loadVisible(visibleIDs: readonly number[]) {
  visiblePages = [...new Set(visibleIDs.map(pageOf))]
  for (const page of visiblePages) {
    if (pending.has(page) || failed.value.has(page) || cache.value.has(page * pageSize + 1)) continue
    void loadPage(page)
  }
  report()
}

// Ask again for the failed ranges the reader is looking at; others wait until they are shown and retried.
function retryVisible() {
  retrying.value = true
  for (const page of visiblePages) if (failed.value.has(page)) void loadPage(page)
}

// The button stays in place and only becomes unavailable, so it keeps keyboard focus through a retry.
const retry = useActionBinding({
  pending: retrying,
  canInvoke: () => status.value === 'failed',
  invoke: retryVisible,
})

onScopeDispose(() => pending.forEach(controller => controller.abort()))

const listHandlers = defineComponentHandlers('VirtualList', {
  planChange({ placements }) {
    loadVisible(placements.filter(item => item.visible).map(item => Number(item.id)))
  },
})
</script>

<template>
  <div class="catalog-bar">
    <strong>소장 도서 {{ number.format(total) }}권</strong>
    <UIButton size="sm" variant="outline" @click="list?.scrollToID(target, 'start')">{{ number.format(target) }}번째 도서로 이동</UIButton>
    <UIButton size="sm" variant="outline" :action="retry">못 받은 범위 다시 요청</UIButton>
  </div>
  <UIVirtualList ref="list" :items="ids" :get-i-d="id => id" :item-size="46" defer-initial-layout
    aria-label="범위별로 받아 오는 소장 도서" v-bind="listHandlers">
    <template #item="{ value }">
      <span v-if="cache.has(value)" class="book">
        <strong class="book__title">{{ cache.get(value)?.title }}</strong>
        <span class="book__author">{{ cache.get(value)?.author }}</span>
      </span>
      <span v-else-if="failed.has(pageOf(value))" class="book__notice">{{ number.format(value) }}번째 도서를 받지 못했습니다</span>
      <span v-else class="book__notice"><UISpinner /> {{ number.format(value) }}번째 도서를 불러오는 중</span>
    </template>
  </UIVirtualList>
</template>

<style scoped>
.catalog-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--opus-space-sm);
  min-block-size: var(--opus-control-height-sm);
  font-size: var(--opus-font-size-body-sm);
}

.book {
  display: flex;
  align-items: baseline;
  gap: var(--opus-space-sm);
  min-inline-size: 0;
}

.book__title {
  min-inline-size: 0;
  overflow: hidden;
  font-weight: 650;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.book__author,
.book__notice {
  flex: none;
  color: var(--opus-color-text-muted);
}

.book__notice {
  display: inline-flex;
  align-items: center;
  gap: var(--opus-space-xs);
}
</style>
