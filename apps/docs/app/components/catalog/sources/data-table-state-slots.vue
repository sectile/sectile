<script setup lang="ts">
import { createDataTableComponents, useDataTable } from '@sectile/opus'
import { computed, ref, watch } from 'vue'

type Options = NonNullable<Parameters<typeof useDataTable>[0]>

// `source` answers like a server. The body shows its own loading, empty and failed notices instead of the built-in rows.
const { source } = defineProps<{ source: Options['source'] }>()

// The table's load status, for the application to show next to the table.
const status = defineModel<typeof table.status.value>('status', { default: 'not-loaded' })

const search = ref('')

const table = useDataTable({
  source,
  defaultAccessState: { kind: 'page', page: 1, itemsPerPage: 8, visibleRowCount: null, pagination: null },
})
const DataTable = createDataTableComponents(table)

watch(table.status, value => { status.value = value }, { immediate: true })

// A filter names columns the first answer defines, so the search waits until the table has loaded once.
const searchable = computed(() => !['not-loaded', 'loading-initial', 'error-initial'].includes(table.status.value))

function applySearch() {
  if (search.value.trim() === '') table.dispatch({ type: 'remove-filter', id: 'title-search' })
  else table.dispatch({ type: 'set-filter', filter: { id: 'title-search', scope: 'column', columnID: 'title', predicate: 'contains', value: search.value } })
}

function clearSearch() {
  search.value = ''
  applySearch()
}
</script>

<template>
  <div class="catalog-search">
    <UISearchField v-model="search" class="catalog-search__field" size="sm" label="도서명 검색" placeholder="도서명 검색" :debounce="250" :disabled="!searchable" @search="applySearch" />
  </div>
  <div class="catalog" data-opus-tabular-scroll role="region" aria-label="도서 스크롤 영역" tabindex="0">
    <DataTable.Provider>
      <DataTable.Root aria-label="소장 도서">
        <DataTable.Header>
          <DataTable.HeaderRow>
            <DataTable.ColumnHeader column="title">도서명</DataTable.ColumnHeader>
            <DataTable.ColumnHeader column="author">저자</DataTable.ColumnHeader>
            <DataTable.ColumnHeader column="status">대출 상태</DataTable.ColumnHeader>
          </DataTable.HeaderRow>
        </DataTable.Header>
        <DataTable.Body>
          <template #default="{ row }">
            <DataTable.Cell column="title" data-opus-tabular-primary>{{ row.cells.title }}</DataTable.Cell>
            <DataTable.Cell column="author">{{ row.cells.author }}</DataTable.Cell>
            <DataTable.Cell column="status">{{ row.cells.status }}</DataTable.Cell>
          </template>
          <!-- A table's notice is one row that spans every column. -->
          <template #loading>
            <tr>
              <td class="notice" colspan="3">서가에서 도서를 찾고 있습니다. 잠시만 기다려 주세요.</td>
            </tr>
          </template>
          <template #empty="{ status: reason }">
            <tr>
              <td class="notice" colspan="3">
                <template v-if="reason === 'empty-no-matches'">
                  ‘{{ search }}’에 맞는 도서가 없습니다. 다른 낱말로 찾아 보세요.
                  <UIButton size="sm" variant="outline" @click="clearSearch">검색 지우기</UIButton>
                </template>
                <template v-else>이 도서관에는 아직 등록된 도서가 없습니다.</template>
              </td>
            </tr>
          </template>
          <template #error="{ retryable, retry }">
            <tr>
              <td class="notice" colspan="3">
                <span role="alert">도서 목록을 가져오지 못했습니다.</span>
                <UIButton v-if="retryable !== false" size="sm" variant="outline" @click="retry">다시 불러오기</UIButton>
                <template v-else>접근 권한이 없습니다. 사서에게 문의해 주세요.</template>
              </td>
            </tr>
          </template>
        </DataTable.Body>
      </DataTable.Root>
    </DataTable.Provider>
  </div>
</template>

<style scoped>
.catalog-search {
  margin-block-end: var(--opus-space-sm);
}

.catalog-search__field {
  max-inline-size: 20rem;
}

.notice {
  padding: var(--opus-space-lg) var(--opus-space-md);
  color: var(--opus-color-text-muted);
  text-align: center;
}

.notice > :where(button) {
  margin-inline-start: var(--opus-space-sm);
}
</style>
