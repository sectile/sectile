<script setup lang="ts">
import { createDataTableComponents, createTabularSource, useDataTable } from "@connextable/ui";
import { computed, watchEffect } from "vue";

const expenseRequests = [
  { kind: "leaf", id: "E-121", cells: { title: "촬영 장비 임대", status: "대기", amount: 320000 } },
  { kind: "leaf", id: "E-122", cells: { title: "테스트 기기 구매", status: "승인", amount: 1250000 } },
  { kind: "leaf", id: "E-123", cells: { title: "세미나 장소 대관", status: "대기", amount: 960000 } },
  { kind: "leaf", id: "E-124", cells: { title: "워크숍 소모품", status: "대기", amount: 85000 } },
  { kind: "leaf", id: "E-125", cells: { title: "디자인 도구 구독", status: "승인", amount: 220000 } },
  { kind: "leaf", id: "E-126", cells: { title: "팀 회의 다과", status: "승인", amount: 64000 } },
  { kind: "leaf", id: "E-127", cells: { title: "전시회 입장권", status: "대기", amount: 175000 } },
  { kind: "leaf", id: "E-128", cells: { title: "협력사 정보보호 교육 및 접근성 검증 자료 제작", status: "승인", amount: 480000 } },
] as const;

const source = createTabularSource({
  columns: [{ id: "title", capabilities: ["filter"] }, { id: "status", capabilities: ["filter"] }, { id: "amount", capabilities: ["sort"] }],
  source: {
    read({ query }) {
      const status = query.filters.find(filter => filter.id === "status")?.value;
      const itemIDs = query.filters.find(filter => filter.id === "title")?.value;
      const sort = query.sort.find(entry => entry.columnID === "amount");
      const rows = expenseRequests.filter(row =>
        (!status || row.cells.status === status) && (!Array.isArray(itemIDs) || itemIDs.includes(row.id)));
      if (sort) {
        const direction = sort.direction === "ascending" ? 1 : -1;
        rows.sort((a, b) => direction * (a.cells.amount - b.cells.amount));
      }
      return { rows };
    },
  },
});

const table = useDataTable({ source });

const rowCount = defineModel<number>("rowCount");

watchEffect(() => {
  const state = table.acceptedViewState.value;
  rowCount.value = state.kind === "none" ? undefined : state.view.rows.length;
});

const statusOptions = [
  { value: "all", label: "모든 상태" },
  { value: "대기", label: "대기" },
  { value: "승인", label: "승인" },
];
const itemOptions = expenseRequests.map(row => ({ value: row.id, label: row.cells.title }));

const won = new Intl.NumberFormat("ko-KR", { style: "currency", currency: "KRW" });

const Table = createDataTableComponents(table);

function setColumnFilter(columnID: "status" | "title", predicate: "equals" | "one-of", value?: string | readonly string[]) {
  const query = table.snapshot.value.state.query;
  const filters = query.filters.filter(filter => filter.id !== columnID);
  if (value !== undefined) {
    filters.push({ id: columnID, scope: "column", columnID, predicate, value });
  }
  table.dispatch({ type: "set-query", query: { ...query, filters } });
}

const statusFilter = computed({
  get() {
    return String(table.snapshot.value.state.query.filters.find(filter => filter.id === "status")?.value ?? "all");
  },
  set(value: string) {
    setColumnFilter("status", "equals", value === "all" ? undefined : value);
  },
});

const itemFilter = computed({
  get(): readonly string[] {
    const value = table.snapshot.value.state.query.filters.find(filter => filter.id === "title")?.value;
    return Array.isArray(value) ? value.filter((id): id is string => typeof id === "string") : [];
  },
  set(value: readonly string[]) {
    setColumnFilter("title", "one-of", value.length ? value : undefined);
  },
});
</script>

<template>
  <Table.Provider>
    <div data-ui-tabular-scroll tabindex="0" role="region" aria-label="비용 승인 요청 표 스크롤 영역">
      <Table.Root aria-label="비용 승인 요청">
        <Table.Header>
          <Table.HeaderRow>
            <Table.ColumnHeader column="title">
              <div class="example-column-heading">
                <span class="example-column-heading__label">비용 항목</span>
                <div class="example-column-heading__actions">
                  <UITabularFilterPopover label="비용 항목 필터" :value="itemFilter.join(',')">
                    <UICheckboxGroup v-model="itemFilter" :options="itemOptions" aria-label="비용 항목 선택" />
                  </UITabularFilterPopover>
                </div>
              </div>
            </Table.ColumnHeader>
            <Table.ColumnHeader column="status">
              <div class="example-column-heading">
                <span class="example-column-heading__label">승인 상태</span>
                <div class="example-column-heading__actions">
                  <UITabularFilterPopover label="승인 상태 필터" :value="statusFilter === 'all' ? '' : statusFilter">
                    <UIRadioGroup v-model="statusFilter" :options="statusOptions" aria-label="승인 상태 선택" />
                  </UITabularFilterPopover>
                </div>
              </div>
            </Table.ColumnHeader>
            <Table.ColumnHeader column="amount" data-ui-tabular-align="end">
              <div class="example-column-heading amount-heading">
                <span class="example-column-heading__label">요청 금액</span>
                <div class="example-column-heading__actions">
                  <Table.SortTrigger column="amount" aria-label="요청 금액 정렬" />
                </div>
              </div>
            </Table.ColumnHeader>
          </Table.HeaderRow>
        </Table.Header>
        <Table.Body>
          <template #default="{ row }">
            <Table.Cell column="title">{{ row.cells.title }}</Table.Cell>
            <Table.Cell column="status">
              <UIBadge dot :tone="row.cells.status === '승인' ? 'success' : 'warning'">
                {{ row.cells.status }}
              </UIBadge>
            </Table.Cell>
            <Table.Cell column="amount" class="amount-cell" data-ui-tabular-align="end" data-ui-tabular-numeric>
              {{ won.format(row.cells.amount) }}
            </Table.Cell>
          </template>
          <template #empty>
            <tr v-if="rowCount === 0"><td class="ui-tabular-empty" colspan="3">조건에 맞는 요청이 없습니다.</td></tr>
          </template>
        </Table.Body>
      </Table.Root>
    </div>
  </Table.Provider>
</template>

<style scoped>
.amount-heading {
  justify-content: flex-end;
}

.amount-cell,
.example-column-heading__label {
  white-space: nowrap;
}

.example-column-heading,
.example-column-heading__actions {
  display: flex;
  align-items: center;
  gap: var(--ui-space-xs);
}

.example-column-heading__actions {
  flex: none;
  block-size: 1lh;
}
</style>
