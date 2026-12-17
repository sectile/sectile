<script lang="ts">
export interface SelectionReport {
  readonly allMatching: boolean
  readonly count: number
  /** How many titles the search matches, or null while it is unknown. */
  readonly matching: number | null
}
</script>

<script setup lang="ts">
import { createDataTableComponents, useDataTable } from '@sectile/opus'
import { ref, shallowRef, watchEffect } from 'vue'

type Options = NonNullable<Parameters<typeof useDataTable>[0]>
type Selection = Parameters<NonNullable<Options['onRowSelectionChange']>>[0]

// `source` filters the titles by the search of the query and reports how many of them match.
const { source, initialView } = defineProps<{
  source: Options['source']
  initialView: Options['initialView']
}>()

const report = defineModel<SelectionReport>('report', { default: () => ({ allMatching: false, count: 0, matching: null }) })

const selection = shallowRef<Selection | null>(null)

const table = useDataTable({
  source,
  initialView,
  defaultAccessState: { kind: 'page', page: 1, itemsPerPage: 8, visibleRowCount: null, pagination: null },
  // `all-matching` names every row the query matches except the ones excluded by hand.
  onRowSelectionChange(next) { selection.value = next },
})
const DataTable = createDataTableComponents(table)

watchEffect(() => {
  const state = table.acceptedViewState.value
  const known = state.kind !== 'none' && state.view.matchingLeafCount.kind === 'known'
  const matching = known ? state.view.matchingLeafCount.value : null
  const current = selection.value
  report.value = {
    matching,
    allMatching: current?.kind === 'all-matching',
    count: current === null ? 0 : current.kind === 'all-matching' ? (matching ?? 0) - current.excludedRowIDs.length : current.rowIDs.length,
  }
})

const query = ref('')

// One global search filter looks for every word in the title and the author; a blank search removes it.
function applySearch() {
  if (query.value.trim() === '') table.dispatch({ type: 'remove-filter', id: 'search' })
  else table.dispatch({ type: 'set-filter', filter: { id: 'search', scope: 'global', predicate: 'search', value: { text: query.value, columnIDs: ['title', 'author'] } } })
}
</script>

<template>
  <div class="bulk">
    <UISearchField v-model="query" class="bulk__search" size="sm" label="도서 검색" placeholder="도서명이나 저자" :debounce="250" @search="applySearch" />
    <div class="catalog" data-opus-tabular-scroll tabindex="0" role="region" aria-label="검색한 도서 스크롤 영역">
      <DataTable.Provider>
        <DataTable.Root aria-label="검색한 도서">
          <DataTable.Header>
            <DataTable.HeaderRow>
              <DataTable.ColumnHeader column="title">
                <span class="heading">
                  <DataTable.BulkSelectionControl :target="{ kind: 'all-matching' }" aria-label="검색한 도서 모두 선택" />
                  도서명
                </span>
              </DataTable.ColumnHeader>
              <DataTable.ColumnHeader column="author">저자</DataTable.ColumnHeader>
              <DataTable.ColumnHeader column="branch">소장 도서관</DataTable.ColumnHeader>
            </DataTable.HeaderRow>
          </DataTable.Header>
          <DataTable.Body v-slot="{ row }">
            <DataTable.Cell column="title" data-opus-tabular-primary>
              <span class="heading">
                <DataTable.SelectionControl name="row" :value="row.id" :aria-label="`${row.cells.title} 선택`" />
                {{ row.cells.title }}
              </span>
            </DataTable.Cell>
            <DataTable.Cell column="author">{{ row.cells.author }}</DataTable.Cell>
            <DataTable.Cell column="branch">{{ row.cells.branch }}</DataTable.Cell>
          </DataTable.Body>
        </DataTable.Root>
      </DataTable.Provider>
    </div>
  </div>
</template>

<style scoped>
.bulk {
  display: grid;
  gap: var(--opus-space-sm);
}

.bulk__search {
  max-inline-size: 20rem;
}

.heading {
  display: inline-flex;
  align-items: center;
  gap: var(--opus-space-sm);
  min-inline-size: 0;
}
</style>
