<script setup lang="ts">
import type { TabularQueryParamInput, TabularQueryParamRecord } from '@sectile/opus'
import { computed, ref } from 'vue'
import { createInternalLibraryTitles, internalLibraryColumns } from '~/data/internal-subjects'
import { createInternalPreviewHarness } from '~/utils/internal-preview-harness'
import { internalRemotePage } from '~/utils/internal-remote-page'
import Example, { params } from '../sources/remote-data-table-address.vue'

const titles = createInternalLibraryTitles()

// The service reads the parameters it is sent, as a real one would.
const harness = createInternalPreviewHarness((parameters: TabularQueryParamRecord) => {
  const { items, total } = internalRemotePage(titles, internalLibraryColumns, {
    query: params.fromParams(parameters),
    access: { page: Number(parameters.page), itemsPerPage: Number(parameters.size) },
  })
  return { total, books: items.map(({ id, title, category, dueDate, loanCount }) => ({ id, title, category, dueDate, loanCount })) }
}, { settings: { delayMs: 400 } })

// Each link is an address a bookmark could hold; the last one carries values that do not fit their columns.
const links: readonly { readonly label: string, readonly address: TabularQueryParamRecord }[] = [
  { label: '문학과 역사, 많이 빌린 순', address: { category: ['문학', '역사'], sort: 'loanCount.desc' } },
  { label: '12월에 반납할 도서', address: { dueFrom: '2026-12-01', dueTo: '2026-12-31', sort: 'dueDate.asc' } },
  { label: '값이 잘못된 주소', address: { category: '만화', dueFrom: '2026-02-31', sort: 'loanCount.desc' } },
]
const address = ref<TabularQueryParamInput>(links[0]!.address)

const shown = computed(() => {
  const search = new URLSearchParams()
  for (const [name, value] of Object.entries(address.value)) for (const item of [value].flat()) search.append(name, String(item))
  return search.size === 0 ? '/books' : `/books?${decodeURIComponent(search.toString())}`
})
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UIButton v-for="link in links" :key="link.label" size="sm" variant="outline" @click="address = link.address">{{ link.label }}</UIButton>
    </template>
    <Example v-model:address="address" :read-books="harness.read" />
    <template #footer>
      <output aria-live="polite">주소 {{ shown }}</output>
    </template>
  </InternalExample>
</template>
