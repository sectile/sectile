<script lang="ts">
export interface SortRule {
  readonly columnID: string
  readonly direction: 'ascending' | 'descending'
}

// The comparator each sortable column asks the source for.
const comparators = new Map([['title', 'text'], ['author', 'text'], ['publishedYear', 'number'], ['loanCount', 'number']])

/** The sort of an address such as `loanCount.desc,title.asc`; a part that names an unknown column or direction is left out. */
export function parseSort(text: string) {
  const seen = new Set<string>()
  return text.split(',').flatMap(part => {
    const [columnID = '', direction] = part.trim().split('.')
    const comparator = comparators.get(columnID)
    if (comparator === undefined || (direction !== 'asc' && direction !== 'desc') || seen.has(columnID)) return []
    seen.add(columnID)
    return [{ id: columnID, columnID, comparator, direction: direction === 'asc' ? 'ascending' as const : 'descending' as const }]
  })
}

export function formatSort(sort: readonly SortRule[]) {
  return sort.map(rule => `${rule.columnID}.${rule.direction === 'ascending' ? 'asc' : 'desc'}`).join(',')
}

/** The whole query for a sort: this table sorts and nothing else. */
export function sortQuery(text: string) {
  return { sort: parseSort(text), filters: [], groups: [], aggregates: [], pivots: [] }
}
</script>

<script setup lang="ts">
import { createDataTableComponents, useDataTable } from '@sectile/opus'
import { computed, watch } from 'vue'

type Options = NonNullable<Parameters<typeof useDataTable>[0]>

const { source, initialView } = defineProps<{
  source: Options['source']
  initialView: Options['initialView']
}>()

// The application owns the query. It keeps the sort as the text of an address and hands the table the query that text means.
const sort = defineModel<string>('sort', { default: 'loanCount.desc' })
const query = computed(() => sortQuery(sort.value))

const table = useDataTable({
  source,
  initialView,
  query,
  // A sort button proposes a new query; the table shows it once the application has accepted it into `query`.
  onQueryChange: next => { sort.value = formatSort(next.sort) },
  defaultAccessState: { kind: 'page', page: 1, itemsPerPage: 8, visibleRowCount: null, pagination: null },
})
const DataTable = createDataTableComponents(table)

// The table's load status, for the application to show while a sort is on its way or has failed.
const status = defineModel<typeof table.status.value>('status', { default: 'not-loaded' })
watch(table.status, value => { status.value = value }, { immediate: true })
</script>

<template>
  <div class="catalog" data-opus-tabular-scroll role="region" aria-label="주소로 정렬한 도서 스크롤 영역" tabindex="0">
    <DataTable.Provider>
      <DataTable.Root aria-label="소장 도서">
        <DataTable.Header>
          <DataTable.HeaderRow>
            <DataTable.ColumnHeader column="title">
              도서명
              <DataTable.SortTrigger column="title" aria-label="도서명 정렬" />
            </DataTable.ColumnHeader>
            <DataTable.ColumnHeader column="author">
              저자
              <DataTable.SortTrigger column="author" aria-label="저자 정렬" />
            </DataTable.ColumnHeader>
            <DataTable.ColumnHeader column="publishedYear" data-opus-tabular-align="end">
              출판연도
              <DataTable.SortTrigger column="publishedYear" aria-label="출판연도 정렬" />
            </DataTable.ColumnHeader>
            <DataTable.ColumnHeader column="loanCount" data-opus-tabular-align="end">
              누적 대출
              <DataTable.SortTrigger column="loanCount" aria-label="누적 대출 정렬" />
            </DataTable.ColumnHeader>
          </DataTable.HeaderRow>
        </DataTable.Header>
        <DataTable.Body>
          <template #default="{ row }">
            <DataTable.Cell column="title" data-opus-tabular-primary>{{ row.cells.title }}</DataTable.Cell>
            <DataTable.Cell column="author">{{ row.cells.author }}</DataTable.Cell>
            <DataTable.Cell column="publishedYear" data-opus-tabular-align="end" data-opus-tabular-numeric>{{ row.cells.publishedYear }}</DataTable.Cell>
            <DataTable.Cell column="loanCount" data-opus-tabular-align="end" data-opus-tabular-numeric>{{ row.cells.loanCount }}회</DataTable.Cell>
          </template>
        </DataTable.Body>
      </DataTable.Root>
    </DataTable.Provider>
  </div>
</template>
