<script lang="ts">
import { computed } from "vue";
import { createDataTableComponents, useDataTable } from "@connextable/ui";

export const columns = [
  { id: "filename", label: "문서" },
  { id: "owner", label: "담당자" },
  { id: "version", label: "버전" },
] as const;
</script>

<script setup lang="ts">
import { watch } from "vue";
const rows = [
  { kind: "leaf", id: "1", cells: { filename: "접근성 안내", owner: "민지", version: "1.8" } },
  { kind: "leaf", id: "2", cells: { filename: "서비스 정책", owner: "서준", version: "3.1" } },
  { kind: "leaf", id: "3", cells: { filename: "예약 관리", owner: "지우", version: "2.4" } },
] as const;

const table = useDataTable({
  source: request => ({
    ...request, rows, viewRevision: request.requestID,
    matchingLeafCount: { kind: "known", value: rows.length },
    visibleRowCount: { kind: "known", value: rows.length },
    columnSchema: { revision: request.columnSchemaRevision, columns, headers: [] },
    removedRowIDs: [],
  }),
});

const columnState = computed(() => table.snapshot.value.state.columnState);

const visible = computed(() => columns.filter(column => !columnState.value.hidden.includes(column.id)));

const visibleCount = defineModel<number>("visibleCount", { default: columns.length });

watch(() => visible.value.length, count => { visibleCount.value = count; });

const Table = createDataTableComponents(table);

function toggleColumn(id: string) {
  const state = columnState.value;
  const hidden = state.hidden.includes(id) ? state.hidden.filter(value => value !== id) : [...state.hidden, id];
  table.dispatch({ type: "set-column-state", columnState: { ...state, hidden } });
}
</script>

<template>
  <div class="example-surface__bar">
    <UIToggleButton v-for="column in columns.slice(1)" :key="column.id" variant="outline" size="sm"
      :model-value="!columnState.hidden.includes(column.id)" @update:model-value="toggleColumn(column.id)">
      {{ column.label }}
    </UIToggleButton>
  </div>
  <Table.Provider>
    <Table.Root aria-label="문서 버전 목록">
      <Table.Header>
        <Table.HeaderRow>
          <Table.ColumnHeader v-for="column in visible" :key="column.id" :column="column.id">{{ column.label }}</Table.ColumnHeader>
        </Table.HeaderRow>
      </Table.Header>
      <Table.Body v-slot="{ row }">
        <Table.Cell v-for="column in visible" :key="column.id" :column="column.id">{{ row.cells[column.id] }}</Table.Cell>
      </Table.Body>
    </Table.Root>
  </Table.Provider>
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
