<script lang="ts">
import { createClientTabularResolver, createTabularComparators, createTabularPredicates } from '@sectile/opus'

export interface Book {
  readonly id: string
  readonly title: string
  readonly category: string
  readonly status: string
  /** `YYYY-MM-DD`, or null while the copy is on the shelf. */
  readonly dueDate: string | null
}

const dayMilliseconds = 24 * 60 * 60 * 1000

/**
 * The catalog service. Next to the built-in predicates it registers `due-within`, a predicate of its own: a copy
 * passes when it is due at most `value` days after `today`, so copies already overdue pass too. A filter names
 * a predicate by its key, and a key the service does not know fails the request.
 */
export function createBookService(books: readonly Book[], today: string) {
  const start = Date.parse(today)
  return createClientTabularResolver<Book>({
    records: books,
    columnSchema: {
      revision: 0,
      headers: [],
      columns: [
        { id: 'title', size: 200, capabilities: ['sort', 'filter'], sortComparator: 'text' },
        { id: 'category', size: 110, capabilities: ['sort', 'filter'], sortComparator: 'text' },
        { id: 'status', size: 110, capabilities: ['sort', 'filter'], sortComparator: 'text' },
        { id: 'dueDate', size: 170, capabilities: ['sort', 'filter'], sortComparator: 'date' },
      ],
    },
    getRowID: book => book.id,
    getValue: (book, columnID) => book[columnID as keyof Book] ?? null,
    policies: {
      comparators: createTabularComparators(),
      predicates: {
        ...createTabularPredicates(),
        'due-within': (book, filter) => book.dueDate !== null && typeof filter.value === 'number'
          && Date.parse(book.dueDate) - start <= filter.value * dayMilliseconds,
      },
    },
  })
}
</script>

<script setup lang="ts">
import { createDataTableComponents, useDataTable } from '@sectile/opus'
import { watch, watchEffect } from 'vue'

type Options = NonNullable<Parameters<typeof useDataTable>[0]>

// `source` answers with the books that pass every filter of the query, `due-within` included.
const { source, initialView } = defineProps<{
  source: Options['source']
  initialView: Options['initialView']
}>()

const table = useDataTable({
  source,
  initialView,
  defaultAccessState: { kind: 'page', page: 1, itemsPerPage: 8, visibleRowCount: null, pagination: null },
})
const DataTable = createDataTableComponents(table)

const matching = defineModel<number>('matching')
// The table's load status, for the application to show while a filter is on its way or has failed.
const status = defineModel<typeof table.status.value>('status', { default: 'not-loaded' })

watch(table.status, value => { status.value = value }, { immediate: true })
watchEffect(() => {
  const state = table.acceptedViewState.value
  const count = state.kind === 'none' ? undefined : state.view.matchingLeafCount
  matching.value = count?.kind === 'known' ? count.value : undefined
})

const labels = { dueDate: '반납 예정일' }
const choices = [
  { value: 'all', label: '모든 도서' },
  { value: '0', label: '오늘까지' },
  { value: '3', label: '3일 안' },
  { value: '7', label: '7일 안' },
]

// The chip of the summary says it in words; the value of the filter stays a number of days.
const describe = ({ predicate, value }: { readonly predicate: string; readonly value: unknown }) =>
  predicate === 'due-within' ? (value === 0 ? '오늘까지, 연체 포함' : `${value}일 안, 연체 포함`) : null
</script>

<template>
  <div class="filters">
    <UITabularFilterSummary :controller="table" :labels :format="describe" />
    <div class="catalog" data-opus-tabular-scroll role="region" aria-label="반납 기한으로 거른 도서 스크롤 영역" tabindex="0">
      <DataTable.Provider>
        <DataTable.Root aria-label="소장 도서">
          <DataTable.Header>
            <DataTable.HeaderRow>
              <DataTable.ColumnHeader column="title">도서명</DataTable.ColumnHeader>
              <DataTable.ColumnHeader column="category">분류</DataTable.ColumnHeader>
              <DataTable.ColumnHeader column="status">대출 상태</DataTable.ColumnHeader>
              <DataTable.ColumnHeader column="dueDate" data-opus-tabular-align="end">
                {{ labels.dueDate }}
                <!-- The panel is your own control; it writes a filter that names the predicate `due-within`. -->
                <UITabularFilterPopover
                  :label="`${labels.dueDate} 필터`"
                  :controller="table"
                  column="dueDate"
                  predicate="due-within"
                  id="due-soon"
                  v-slot="{ value, setValue }"
                >
                  <UIRadioGroup
                    :model-value="typeof value === 'number' ? String(value) : 'all'"
                    :options="choices"
                    :aria-label="`${labels.dueDate} 선택`"
                    @update:model-value="days => setValue(days === 'all' ? null : Number(days))"
                  />
                </UITabularFilterPopover>
              </DataTable.ColumnHeader>
            </DataTable.HeaderRow>
          </DataTable.Header>
          <DataTable.Body>
            <template #default="{ row }">
              <DataTable.Cell column="title" data-opus-tabular-primary>{{ row.cells.title }}</DataTable.Cell>
              <DataTable.Cell column="category">{{ row.cells.category }}</DataTable.Cell>
              <DataTable.Cell column="status">{{ row.cells.status }}</DataTable.Cell>
              <DataTable.Cell column="dueDate" data-opus-tabular-align="end" data-opus-tabular-numeric>{{ row.cells.dueDate ?? '서가에 있음' }}</DataTable.Cell>
            </template>
          </DataTable.Body>
        </DataTable.Root>
      </DataTable.Provider>
    </div>
  </div>
</template>

<style scoped>
.filters {
  display: grid;
  gap: var(--opus-space-sm);
}
</style>
