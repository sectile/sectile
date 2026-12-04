<script lang="ts">
export const rows = [
  { kind: "leaf", id: "EX-018", cells: { name: "장비 대여", amount: 86000, note: "워크숍에서 사용할 프로젝터 1대와 화면을 대여했습니다." } },
  { kind: "leaf", id: "EX-027", cells: { name: "회의실 이용", amount: 145000, note: "외부 인터뷰 3회에 사용한 회의실 비용입니다." } },
  { kind: "leaf", id: "EX-031", cells: { name: "교통비", amount: 32000, note: "행사 장소까지 이동하며 사용한 교통비입니다." } },
] as const;
</script>

<script setup lang="ts">
import { ArrowUpRight, Receipt } from "@lucide/vue";
import { createDataTableComponents, useDataTable } from "@connextable/ui";

const opened = defineModel<(typeof rows)[number]>("opened");

const won = new Intl.NumberFormat("ko-KR");

const table = useDataTable({
  source: request => ({
    ...request, rows, viewRevision: request.requestID,
    matchingLeafCount: { kind: "known", value: rows.length },
    visibleRowCount: { kind: "known", value: rows.length },
    columnSchema: {
      revision: request.columnSchemaRevision,
      columns: [{ id: "name" }, { id: "amount" }, { id: "note" }], headers: [],
    },
    removedRowIDs: [],
  }),
});

const Table = createDataTableComponents(table);
</script>

<template>
  <Table.Provider>
    <Table.Root aria-label="비용 내역">
      <Table.Header>
        <Table.HeaderRow>
          <Table.ColumnHeader column="name">항목</Table.ColumnHeader>
          <Table.ColumnHeader column="amount" data-ui-tabular-align="end">금액</Table.ColumnHeader>
          <Table.ColumnHeader column="note" data-ui-tabular-align="end">상세</Table.ColumnHeader>
        </Table.HeaderRow>
      </Table.Header>
      <Table.Body v-slot="{ row }">
        <Table.Cell column="name">
          <span class="example-label">
            <span class="example-label__icon" aria-hidden="true"><Receipt /></span>
            <span class="example-label__text">
              <strong>{{ row.cells.name }}</strong>
              <span class="example-label__detail">{{ String(row.id) }}</span>
            </span>
          </span>
        </Table.Cell>
        <Table.Cell column="amount" data-ui-tabular-align="end" data-ui-tabular-numeric>{{ won.format(row.cells.amount) }}원</Table.Cell>
        <Table.Cell column="note" data-ui-tabular-align="end">
          <UIToggleButton size="sm" variant="ghost" :icon="ArrowUpRight" :label="`${row.cells.name} 상세`"
            :model-value="opened?.id === row.id" @update:model-value="opened = rows.find(item => item.id === row.id)" />
        </Table.Cell>
      </Table.Body>
    </Table.Root>
  </Table.Provider>
</template>

<style scoped>
.example-label {
  display: inline-flex;
  align-items: center;
  gap: var(--ui-space-sm);
  min-inline-size: 0;
}

.example-label__icon {
  display: inline-grid;
  flex: none;
  place-items: center;
  inline-size: 1.75rem;
  aspect-ratio: 1;
  border-radius: var(--ui-radius-sm);
  background: var(--ui-color-accent-soft);
  color: var(--ui-color-accent);
}

.example-label__icon > svg {
  inline-size: 1rem;
  block-size: 1rem;
  stroke-width: 2;
}

.example-label__text {
  display: grid;
  min-inline-size: 0;
  overflow-wrap: anywhere;
}

:where(.example-label strong, .example-label__name) {
  font-weight: 650;
}

.example-label__detail {
  color: var(--ui-color-text-muted);
  font-size: var(--ui-font-size-metadata);
}
</style>
