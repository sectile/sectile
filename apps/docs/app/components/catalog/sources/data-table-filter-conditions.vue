<script setup lang="ts">
import { createDataTableComponents, useDataTable } from '@sectile/opus'
import { watch, watchEffect } from 'vue'

type Options = NonNullable<Parameters<typeof useDataTable>[0]>

// `source` keeps the books that meet every filter of the query. Two filters on the same column are two descriptors,
// each with its own id, so both must hold; `query` starts the table with the two conditions on the title already in place.
const { source, initialView, query } = defineProps<{
  source: Options['source']
  initialView: Options['initialView']
  query: Options['defaultQuery']
}>()

const table = useDataTable({
  source,
  initialView,
  defaultQuery: query,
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

const labels = { title: '도서명', category: '분류', publishedYear: '출판연도' }
const categories = ['총류', '철학', '종교', '사회과학', '자연과학', '기술과학', '예술', '언어', '문학', '역사'].map(value => ({ value, label: value }))

// Both conditions are on the title, so the chips say which one each is.
const describe = ({ columnID, predicate, value }: { readonly columnID: string | null; readonly predicate: string; readonly value: unknown }) =>
  columnID === 'title' && typeof value === 'string' ? (predicate === 'starts-with' ? `${value} 시작` : `${value} 포함`) : null
</script>

<template>
  <div class="filters">
    <UITabularFilterSummary :controller="table" :labels :format="describe" />
    <div class="catalog" data-opus-tabular-scroll role="region" aria-label="조건을 겹쳐 거른 도서 스크롤 영역" tabindex="0">
      <DataTable.Provider>
        <DataTable.Root aria-label="소장 도서">
          <DataTable.Header>
            <DataTable.HeaderRow>
              <DataTable.ColumnHeader column="title">
                {{ labels.title }}
                <!-- One header, two conditions: they differ by `id`, and each writes its own descriptor. -->
                <UITabularFilterPopover :label="`${labels.title} 시작 조건`" :controller="table" column="title" predicate="starts-with" id="title-starts" kind="text" />
                <UITabularFilterPopover :label="`${labels.title} 포함 조건`" :controller="table" column="title" predicate="contains" id="title-contains" kind="text" />
              </DataTable.ColumnHeader>
              <DataTable.ColumnHeader column="category">
                {{ labels.category }}
                <UITabularFilterPopover :label="`${labels.category} 필터`" :controller="table" column="category" kind="multiple" :options="categories" />
              </DataTable.ColumnHeader>
              <DataTable.ColumnHeader column="publishedYear" data-opus-tabular-align="end">
                {{ labels.publishedYear }}
                <UITabularFilterPopover :label="`${labels.publishedYear} 필터`" :controller="table" column="publishedYear" kind="number" />
              </DataTable.ColumnHeader>
            </DataTable.HeaderRow>
          </DataTable.Header>
          <DataTable.Body>
            <template #default="{ row }">
              <DataTable.Cell column="title" data-opus-tabular-primary>{{ row.cells.title }}</DataTable.Cell>
              <DataTable.Cell column="category">{{ row.cells.category }}</DataTable.Cell>
              <DataTable.Cell column="publishedYear" data-opus-tabular-align="end" data-opus-tabular-numeric>{{ row.cells.publishedYear }}</DataTable.Cell>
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
