<script setup lang="ts">
import { computed, ref } from 'vue'
import { createInternalLibraryTitles, internalLibraryColumns } from '~/data/internal-subjects'
import { createInternalPreviewHarness } from '~/utils/internal-preview-harness'
import { createInternalFlatView, internalEmptyView } from '~/utils/internal-subject-resolver'
import { internalTabularStatusLabels, type InternalTabularStatus } from '~/utils/internal-tabular-status'
import Example, { sortQuery } from '../sources/data-table-controlled-sort.vue'

// The first view answers the address the page opens with; every later sort goes through the harness like a server call.
const opening = 'loanCount.desc'
const { resolve, initialView } = createInternalFlatView(createInternalLibraryTitles(), internalLibraryColumns, {
  visible: ['title', 'author', 'publishedYear', 'loanCount'],
  access: { kind: 'page', page: 1, itemsPerPage: 8, cursor: null },
  query: sortQuery(opening),
})
const harness = createInternalPreviewHarness(resolve, { settings: { delayMs: 600 }, empty: internalEmptyView })

// Each link is an address another page or a bookmark could hold; opening one changes the query from outside the table.
const links = [
  { label: '많이 빌린 순 주소', sort: 'loanCount.desc' },
  { label: '최신 출판순 주소', sort: 'publishedYear.desc,title.asc' },
  { label: '정렬 없는 주소', sort: '' },
]
const sort = ref(opening)
const status = ref<InternalTabularStatus>('not-loaded')
const address = computed(() => sort.value === '' ? '/books' : `/books?sort=${sort.value}`)
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UIButton v-for="link in links" :key="link.label" size="sm" variant="outline" @click="sort = link.sort">{{ link.label }}</UIButton>
      <InternalPreviewControls :harness />
    </template>
    <Example v-model:sort="sort" v-model:status="status" :source="harness.read" :initial-view />
    <template #footer>
      <output aria-live="polite">주소 {{ address }}, {{ internalTabularStatusLabels[status] }}</output>
    </template>
  </InternalExample>
</template>
