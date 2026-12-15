<script setup lang="ts">
import { createDataTableComponents, useDataTable } from '@sectile/opus'
import { watch, watchEffect } from 'vue'

type Options = NonNullable<Parameters<typeof useDataTable>[0]>

// `source` filters the books by the descriptors of the query and answers the rows that match.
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
// The application shows the table's load status next to the count of matching books.
const status = defineModel<typeof table.status.value>('status', { default: 'not-loaded' })

watch(table.status, value => { status.value = value }, { immediate: true })
watchEffect(() => {
  const state = table.acceptedViewState.value
  const count = state.kind === 'none' ? undefined : state.view.matchingLeafCount
  matching.value = count?.kind === 'known' ? count.value : undefined
})

const labels = { title: '도서명', category: '분류', status: '대출 상태', publishedYear: '출판연도', dueDate: '반납 예정일' }

const categories = ['총류', '철학', '종교', '사회과학', '자연과학', '기술과학', '예술', '언어', '문학', '역사'].map(value => ({ value, label: value }))
const statuses = ['대출 가능', '대출 중', '예약 있음', '정리 중'].map(value => ({ value, label: value }))
</script>

<template>
  <div class="filters">
    <UITabularFilterSummary :controller="table" :labels />
    <div class="catalog" data-opus-tabular-scroll role="region" aria-label="필터를 적용한 도서 스크롤 영역" tabindex="0">
      <DataTable.Provider>
        <DataTable.Root aria-label="필터를 적용한 도서">
          <DataTable.Header>
            <DataTable.HeaderRow>
              <DataTable.ColumnHeader column="title">
                {{ labels.title }}
                <UITabularFilterPopover :label="`${labels.title} 필터`" :controller="table" column="title" kind="text" />
              </DataTable.ColumnHeader>
              <DataTable.ColumnHeader column="category">
                {{ labels.category }}
                <UITabularFilterPopover :label="`${labels.category} 필터`" :controller="table" column="category" kind="multiple" :options="categories" />
              </DataTable.ColumnHeader>
              <DataTable.ColumnHeader column="status">
                {{ labels.status }}
                <UITabularFilterPopover :label="`${labels.status} 필터`" :controller="table" column="status" predicate="equals" v-slot="{ value, setValue }">
                  <UIRadioGroup
                    :model-value="typeof value === 'string' ? value : 'all'"
                    :options="[{ value: 'all', label: '모든 상태' }, ...statuses]"
                    :aria-label="`${labels.status} 선택`"
                    @update:model-value="status => setValue(status === 'all' ? null : status)"
                  />
                </UITabularFilterPopover>
              </DataTable.ColumnHeader>
              <DataTable.ColumnHeader column="publishedYear" data-opus-tabular-align="end">
                {{ labels.publishedYear }}
                <UITabularFilterPopover :label="`${labels.publishedYear} 필터`" :controller="table" column="publishedYear" kind="number" granularity="year" />
              </DataTable.ColumnHeader>
              <DataTable.ColumnHeader column="dueDate" data-opus-tabular-align="end">
                {{ labels.dueDate }}
                <UITabularFilterPopover :label="`${labels.dueDate} 필터`" :controller="table" column="dueDate" kind="date" />
              </DataTable.ColumnHeader>
            </DataTable.HeaderRow>
          </DataTable.Header>
          <DataTable.Body>
            <template #default="{ row }">
              <DataTable.Cell column="title">{{ row.cells.title }}</DataTable.Cell>
              <DataTable.Cell column="category">{{ row.cells.category }}</DataTable.Cell>
              <DataTable.Cell column="status">{{ row.cells.status }}</DataTable.Cell>
              <DataTable.Cell column="publishedYear" data-opus-tabular-align="end" data-opus-tabular-numeric>{{ row.cells.publishedYear }}</DataTable.Cell>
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
