<script lang="ts">
import { defineComponent, watch } from "vue";
import { createDataTableComponents, createTabularSource, useDataTable } from "@connextable/ui";

type ExampleResult = { accessState: { kind: "page"; page: number } | undefined; rows: readonly { id: string | number }[] };

export const total = 37;

export type VisibleRange = readonly [first: string | number | undefined, last: string | number | undefined];
</script>

<script setup lang="ts">
const visibleRange = defineModel<VisibleRange>("visibleRange");

const sizes = [4, 8, 12];

const pageAccess = (page: number, itemsPerPage: number) => ({
  kind: "page" as const, page, itemsPerPage, visibleRowCount: null, pagination: null,
});

const source = createTabularSource({
  columns: [{ id: "title" }],
  source: {
    read(request) {
      const { page, itemsPerPage } = request.access.kind === "page" ? request.access : pageAccess(1, sizes[0]!);
      const start = (page - 1) * itemsPerPage;
      const rows = Array.from({ length: Math.min(itemsPerPage, total - start) }, (_, index) => {
        const id = start + index + 1;
        return { id: String(id), kind: "leaf" as const, cells: { title: `정산 내역 #${id}` } };
      });
      return { rows, matchingLeafCount: total, visibleRowCount: total };
    },
  },
});

const table = useDataTable({ source, defaultAccessState: pageAccess(3, sizes[0]!) });

const Table = createDataTableComponents(table);

function setSize(size: number, page: number, previousSize: number) {
  const first = (page - 1) * previousSize;
  table.dispatch({ type: "set-access", accessState: pageAccess(Math.floor(first / size) + 1, size) });
}

const ReportResult = defineComponent(
  (props: ExampleResult) => {
    watch(
      () => [props.accessState, props.rows] as const,
      ([accessState, rows]) => { visibleRange.value = accessState ? [rows[0]?.id, rows.at(-1)?.id] : undefined; },
      { immediate: true },
    );
    return () => null;
  },
  { props: ["accessState","rows"] },
);
</script>

<template>
  <Table.Provider v-slot="{ accessState, rows }">
      <template v-if="accessState.kind === 'page'">
          <div class="example-surface__bar">
            <strong>페이지당 행</strong>
            <div>
              <UIToggleButton v-for="size in sizes" :key="size" size="sm" variant="ghost"
                :model-value="size === accessState.itemsPerPage" @update:model-value="setSize(size, accessState.page, accessState.itemsPerPage)">
                {{ size }}행
              </UIToggleButton>
            </div>
          </div>
          <Table.Root aria-label="정산 내역">
            <Table.Header>
              <Table.HeaderRow><Table.ColumnHeader column="title">내역</Table.ColumnHeader></Table.HeaderRow>
            </Table.Header>
            <Table.Body v-slot="{ row }"><Table.Cell column="title">{{ row.cells.title }}</Table.Cell></Table.Body>
          </Table.Root>
        </template>
        <ReportResult :access-state="accessState.kind === 'page' ? accessState : undefined" :rows="rows" />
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
