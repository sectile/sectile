<script setup lang="ts">
import { defineComponentHandlers, createDataTableComponents, useDataTable } from "@connextable/ui";
import { ref, watchEffect } from "vue";

let rows = ["문서 검색", "파일 다운로드", "알림 조회", "계정 설정", "팀 초대"].map((service, index) => ({
  id: service, kind: "leaf" as const, cells: { service, calls: 220 - index * 12 },
}));

const running = ref(false);

const updateCount = defineModel<number>("updateCount", { default: 0 });

const table = useDataTable({
  source: request => ({
    ...request, rows, viewRevision: request.requestID,
    matchingLeafCount: { kind: "known", value: rows.length },
    visibleRowCount: { kind: "known", value: rows.length },
    columnSchema: { revision: request.columnSchemaRevision, columns: [{ id: "service" }, { id: "calls" }], headers: [] },
    removedRowIDs: [],
  }),
});

const Table = createDataTableComponents(table);

function update() {
  updateCount.value++;
  rows = rows.map(row => ({
    ...row, cells: { ...row.cells, calls: row.cells.calls + ((row.id.length * 13 + updateCount.value * 31 + row.id.charCodeAt(0)) % 83) },
  })).sort((a, b) => b.cells.calls - a.cells.calls);
  table.reload();
}

watchEffect(onCleanup => {
  if (!running.value) return;
  const timer = setInterval(update, 1400);
  onCleanup(() => clearInterval(timer));
});

const updateHandlers = defineComponentHandlers("Button", { click: update });
</script>

<template>
  <div class="example-surface__bar">
    <UIButton size="sm" variant="outline" @click="running = !running">{{ running ? "일시정지" : "재생" }}</UIButton>
  </div>
  <Table.Provider>
    <Table.Root aria-label="기능별 요청 수 순위">
      <Table.Header>
        <Table.HeaderRow>
          <Table.ColumnHeader column="service">기능</Table.ColumnHeader>
          <Table.ColumnHeader column="calls" data-ui-tabular-align="end">요청 수</Table.ColumnHeader>
        </Table.HeaderRow>
      </Table.Header>
      <Table.Body manual v-slot="{ rows: ranked }">
        <UITabularRows>
          <Table.Row v-for="row in ranked" :key="row.id" :row-i-d="row.id">
            <Table.Cell :row-i-d="row.id" column="service" data-ui-tabular-primary>{{ row.cells.service }}</Table.Cell>
            <Table.Cell :row-i-d="row.id" column="calls" data-ui-tabular-numeric data-ui-tabular-align="end">{{ row.cells.calls }}건</Table.Cell>
          </Table.Row>
        </UITabularRows>
      </Table.Body>
    </Table.Root>
  </Table.Provider>
  <div class="example-surface__bar"><UIButton size="sm" variant="ghost" v-bind="updateHandlers">한 번 갱신</UIButton></div>
</template>

<style scoped>
.example-surface {
  --example-surface-padding: var(--ui-space-sm);
  --example-surface-radius: var(--ui-radius-lg);
  --example-inner-radius: max(0px, calc(var(--example-surface-radius) - 1px - var(--example-surface-padding)));
  --ui-tabular-radius: var(--example-inner-radius);
  --ui-virtual-radius: var(--example-inner-radius);

  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--example-surface-padding);
  min-inline-size: 0;
  padding: var(--example-surface-padding);
  border: 1px solid var(--ui-color-divider);
  border-radius: var(--example-surface-radius);
  background: var(--ui-color-surface-readonly);
}

.example-surface__bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--ui-space-sm) var(--ui-space-md);
  min-block-size: var(--ui-control-height-small);
  padding-inline: var(--ui-space-xs);
  font-size: var(--ui-font-size-body-sm);
}

.example-surface__bar > output {
  margin: 0;
  padding: 0;
  border: 0;
  color: var(--ui-color-text-muted);
  font-variant-numeric: tabular-nums;
}
</style>
