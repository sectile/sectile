<script setup lang="ts">
import { createDataTableComponents, useDataTable } from '@sectile/opus'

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
const Table = createDataTableComponents(table)

const labels = { title: '도서명', category: '분류', status: '대출 상태', publishedYear: '출판연도', dueDate: '반납 예정일' }

const categories = ['총류', '철학', '종교', '사회과학', '자연과학', '기술과학', '예술', '언어', '문학', '역사'].map(value => ({ value, label: value }))
const statuses = ['대출 가능', '대출 중', '예약 있음', '정리 중'].map(value => ({ value, label: value }))
</script>

<template>
  <div class="filters">
    <UITabularFilterSummary :controller="table" :labels />
    <div class="catalog" data-opus-tabular-scroll role="region" aria-label="필터를 적용한 도서 스크롤 영역" tabindex="0">
      <Table.Provider>
        <Table.Root aria-label="필터를 적용한 도서">
          <Table.Header>
            <Table.HeaderRow>
              <Table.ColumnHeader column="title">
                <span class="heading">
                  {{ labels.title }}
                  <UITabularFilterPopover :label="`${labels.title} 필터`" :controller="table" column="title" kind="text" />
                </span>
              </Table.ColumnHeader>
              <Table.ColumnHeader column="category">
                <span class="heading">
                  {{ labels.category }}
                  <UITabularFilterPopover :label="`${labels.category} 필터`" :controller="table" column="category" kind="multiple" :options="categories" />
                </span>
              </Table.ColumnHeader>
              <Table.ColumnHeader column="status">
                <span class="heading">
                  {{ labels.status }}
                  <UITabularFilterPopover :label="`${labels.status} 필터`" :controller="table" column="status" predicate="equals" v-slot="{ value, setValue }">
                    <UIRadioGroup
                      :model-value="typeof value === 'string' ? value : 'all'"
                      :options="[{ value: 'all', label: '모든 상태' }, ...statuses]"
                      :aria-label="`${labels.status} 선택`"
                      @update:model-value="status => setValue(status === 'all' ? null : status)"
                    />
                  </UITabularFilterPopover>
                </span>
              </Table.ColumnHeader>
              <Table.ColumnHeader column="publishedYear" data-opus-tabular-align="end">
                <span class="heading">
                  {{ labels.publishedYear }}
                  <UITabularFilterPopover :label="`${labels.publishedYear} 필터`" :controller="table" column="publishedYear" kind="number" />
                </span>
              </Table.ColumnHeader>
              <Table.ColumnHeader column="dueDate" data-opus-tabular-align="end">
                <span class="heading">
                  {{ labels.dueDate }}
                  <UITabularFilterPopover :label="`${labels.dueDate} 필터`" :controller="table" column="dueDate" kind="date" />
                </span>
              </Table.ColumnHeader>
            </Table.HeaderRow>
          </Table.Header>
          <Table.Body>
            <template #default="{ row }">
              <Table.Cell column="title">{{ row.cells.title }}</Table.Cell>
              <Table.Cell column="category">{{ row.cells.category }}</Table.Cell>
              <Table.Cell column="status">{{ row.cells.status }}</Table.Cell>
              <Table.Cell column="publishedYear" data-opus-tabular-align="end" data-opus-tabular-numeric>{{ row.cells.publishedYear }}</Table.Cell>
              <Table.Cell column="dueDate" data-opus-tabular-align="end" data-opus-tabular-numeric>{{ row.cells.dueDate ?? '서가에 있음' }}</Table.Cell>
            </template>
            <template #empty>
              <tr><td class="opus-tabular-empty" colspan="5">조건에 맞는 도서가 없습니다.</td></tr>
            </template>
          </Table.Body>
        </Table.Root>
      </Table.Provider>
    </div>
  </div>
</template>

<style scoped>
.filters {
  display: grid;
  gap: var(--opus-space-sm);
}

.heading {
  display: flex;
  align-items: center;
  gap: var(--opus-space-xs);
  min-inline-size: 0;
  white-space: nowrap;
}
</style>
