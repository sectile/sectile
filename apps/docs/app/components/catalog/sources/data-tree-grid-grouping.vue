<script lang="ts">
export const labels = { product: '제품', region: '지역', team: '팀', amount: '매출' } as const
</script>

<script setup lang="ts">
import { ChevronRight } from '@lucide/vue'
import {
  createClientTabularResolver,
  createDataTreeGridComponents,
  createTabularAggregations,
  createTabularComparators,
  createTabularGroupings,
  useDataTreeGrid,
} from '@sectile/opus'

const sales = [
  { id: 's1', product: '노트북', region: '서울', team: '기업', amount: 420 },
  { id: 's2', product: '모니터', region: '서울', team: '기업', amount: 180 },
  { id: 's3', product: '노트북', region: '서울', team: '개인', amount: 260 },
  { id: 's4', product: '키보드', region: '부산', team: '개인', amount: 90 },
  { id: 's5', product: '모니터', region: '부산', team: '기업', amount: 210 },
  { id: 's6', product: '노트북', region: '부산', team: '기업', amount: 330 },
]

type Sale = (typeof sales)[number]
type ColumnID = keyof typeof labels

const groupable: readonly string[] = ['product', 'region', 'team']
const won = new Intl.NumberFormat('ko-KR')

// Grouping and the sum run inside Tabular from these policies. Opus only shows the result.
const resolver = createClientTabularResolver<Sale>({
  records: sales,
  columnSchema: {
    revision: 0, headers: [],
    columns: [
      { id: 'product', capabilities: ['group'] },
      { id: 'region', capabilities: ['group'] },
      { id: 'team', capabilities: ['group'] },
      { id: 'amount', capabilities: ['aggregate'] },
    ],
  },
  getRowID: record => record.id,
  getValue: (record, columnID) => record[columnID as ColumnID],
  policies: {
    comparators: createTabularComparators(),
    grouping: createTabularGroupings(),
    aggregation: createTabularAggregations(),
  },
})

// The table starts grouped by region, so its first view already carries the column schema the query needs.
const defaultQuery = {
  sort: [], filters: [], pivots: [],
  groups: [{ id: 'region', columnID: 'region', policy: 'equals' }],
  aggregates: [{ id: 'amount-sum', columnID: 'amount', policy: 'sum' }],
}
// A built-in group ID is the path of encoded column and value pairs, so ask for it by that path.
const defaultExpansion = [`group/region=${encodeURIComponent('서울')}`]
const access = { kind: 'page', page: 1, itemsPerPage: 50, cursor: null } as const

const tree = useDataTreeGrid({
  source: resolver,
  initialView: resolver.initialView({ access, query: defaultQuery, expansion: defaultExpansion }),
  defaultAccessState: { ...access, visibleRowCount: null, pagination: null },
  defaultQuery,
  defaultExpansion,
})

const Tree = createDataTreeGridComponents(tree)
</script>

<template>
  <Tree.Provider v-slot="{ query }">
    <UITabularGroupPath :groups="query.groups" :controller="tree" :labels="labels" />
    <Tree.Root aria-label="매출">
      <Tree.Header>
        <Tree.HeaderRow>
          <Tree.ColumnHeader
            v-for="id in (['product', 'region', 'team', 'amount'] as const)" :key="id" v-slot="{ columnState }" :column="id"
            :data-opus-tabular-align="id === 'amount' ? 'end' : undefined"
          >
            <span class="grouping-heading">
              {{ labels[id] }}
              <UITabularColumnMenu
                :column="id" :label="labels[id]" :column-state="columnState" :controller="tree"
                :groupable="groupable.includes(id)" :grouped="query.groups.some(group => group.columnID === id)"
              />
            </span>
          </Tree.ColumnHeader>
        </Tree.HeaderRow>
      </Tree.Header>
      <Tree.Body v-slot="{ row }">
        <Tree.Cell column="product" data-opus-tree-column>
          <Tree.RowDisclosure v-if="row.kind === 'group'" :aria-label="`${row.cells[query.groups[row.depth]?.columnID ?? 'product']} 펼치기 또는 접기`">
            <ChevronRight aria-hidden="true" />
          </Tree.RowDisclosure>
          {{ row.kind === 'group' ? row.cells[query.groups[row.depth]?.columnID ?? 'product'] : row.cells.product }}
        </Tree.Cell>
        <Tree.Cell column="region">{{ row.kind === 'group' ? '' : row.cells.region }}</Tree.Cell>
        <Tree.Cell column="team">{{ row.kind === 'group' ? '' : row.cells.team }}</Tree.Cell>
        <Tree.Cell column="amount" data-opus-tabular-align="end" data-opus-tabular-numeric>{{ won.format(Number(row.cells.amount)) }}만원</Tree.Cell>
      </Tree.Body>
    </Tree.Root>
  </Tree.Provider>
</template>

<style scoped>
.grouping-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--opus-space-xs);
  min-inline-size: 0;
}
</style>
