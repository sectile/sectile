<script setup lang="ts">
import { createDataTableComponents, createTabularSource, useDataTable } from "@connextable/ui";

const rows = [
  { kind: "leaf", id: "docs", cells: { service: "문서", status: "정상" } },
  { kind: "leaf", id: "search", cells: { service: "검색", status: "점검 완료" } },
] as const;
let attempts = 0;
const table = useDataTable({
  source: createTabularSource({
    columns: [{ id: "service" }, { id: "status" }],
    source: {
      read() {
        if (++attempts === 2) throw new Error("일시적으로 응답하지 않습니다.");
        return { rows };
      },
    },
  }),
});
const Table = createDataTableComponents(table);
</script>

<template>
  <Table.Provider>
    <Table.Root aria-label="서비스 상태" :aria-busy="table.status.value === 'loading'">
      <Table.Header>
        <Table.HeaderRow>
          <Table.ColumnHeader column="service">서비스</Table.ColumnHeader>
          <Table.ColumnHeader column="status">상태</Table.ColumnHeader>
        </Table.HeaderRow>
      </Table.Header>
      <Table.Body v-slot="{ row }">
        <Table.Cell column="service">{{ row.cells.service }}</Table.Cell>
        <Table.Cell column="status">{{ row.cells.status }}</Table.Cell>
      </Table.Body>
    </Table.Root>
  </Table.Provider>
  <UIButton :loading="table.status.value === 'loading'" @click="table.reload()">
    {{ table.status.value === 'error' ? '다시 시도' : '다시 불러오기' }}
  </UIButton>
</template>
