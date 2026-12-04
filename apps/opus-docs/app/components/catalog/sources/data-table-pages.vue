<script lang="ts">
import { defineComponent, watch } from "vue";
import { ChevronLeft, ChevronRight } from "@lucide/vue";
import { createDataTableComponents, useDataTable } from "@connextable/ui";

type ExampleResult = { accessState: { kind: "page"; page: number } | undefined };

export const total = 25_000;

const pageSize = 6;

export const lastPage = Math.ceil(total / pageSize);

export const number = new Intl.NumberFormat("ko-KR");
</script>

<script setup lang="ts">
const page = defineModel<number>("page");

const pageAccess = (page: number) => ({
  kind: "page" as const, page, itemsPerPage: pageSize, visibleRowCount: null, pagination: null,
});

const table = useDataTable({
  defaultAccessState: pageAccess(1),
  source: (request) => {
    const first = request.access.kind === "page" ? (request.access.page - 1) * request.access.itemsPerPage : request.access.start;
    const count = request.access.kind === "page" ? request.access.itemsPerPage : request.access.count;
    const rows = Array.from({ length: Math.min(count, total - first) }, (_, offset) => {
      const id = first + offset + 1;
      return {
        kind: "leaf" as const, id: String(id),
        cells: { code: `REQ-${String(id).padStart(5, "0")}`, channel: ["웹", "앱", "제휴"][id % 3]!, count: 20 + (id * 37) % 480 },
      };
    });
    return {
      ...request, rows, viewRevision: request.requestID,
      matchingLeafCount: { kind: "known", value: total },
      visibleRowCount: { kind: "known", value: total },
      columnSchema: { revision: request.columnSchemaRevision, columns: [{ id: "code" }, { id: "channel" }, { id: "count" }], headers: [] },
      removedRowIDs: [],
    };
  },
});

const Table = createDataTableComponents(table);

function goToPage(page: number) {
  table.dispatch({ type: "set-access", accessState: pageAccess(page) });
}

const ReportResult = defineComponent(
  (props: ExampleResult) => {
    watch(
      () => [props.accessState] as const,
      ([accessState]) => { page.value = accessState?.page; },
      { immediate: true },
    );
    return () => null;
  },
  { props: ["accessState"] },
);
</script>

<template>
  <Table.Provider v-slot="{ accessState }">
      <template v-if="accessState.kind === 'page'"><Table.Root aria-label="요청 목록">
          <Table.Header>
            <Table.HeaderRow>
              <Table.ColumnHeader column="code">요청 번호</Table.ColumnHeader>
              <Table.ColumnHeader column="channel">채널</Table.ColumnHeader>
              <Table.ColumnHeader column="count" data-ui-tabular-align="end">처리 건수</Table.ColumnHeader>
            </Table.HeaderRow>
          </Table.Header>
          <Table.Body v-slot="{ row }">
            <Table.Cell column="code" data-ui-tabular-numeric>{{ row.cells.code }}</Table.Cell>
            <Table.Cell column="channel">{{ row.cells.channel }}</Table.Cell>
            <Table.Cell column="count" data-ui-tabular-align="end" data-ui-tabular-numeric>{{ number.format(row.cells.count) }}</Table.Cell>
          </Table.Body>
        </Table.Root><div class="example-actions example-actions--footer">
          <UIButton size="sm" variant="outline" :icon="ChevronLeft" label="이전 페이지" :disabled="accessState.page <= 1"
            @click="goToPage(accessState.page - 1)" />
          <UIButton size="sm" variant="outline" :icon="ChevronRight" label="다음 페이지" :disabled="accessState.page >= lastPage"
            @click="goToPage(accessState.page + 1)" />
        </div>
        <ReportResult :access-state="accessState.kind === 'page' ? accessState : undefined" /></template>
    </Table.Provider>
</template>

<style scoped>
.example-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: var(--ui-space-sm);
}

.example-actions--footer {
  min-block-size: var(--ui-control-height-small);
  padding-block-start: var(--ui-space-sm);
  border-block-start: 1px solid var(--ui-color-divider);
}

:where(table, [role="table"], [role="grid"], [role="treegrid"], [data-ui-tabular-scroll]) + .example-actions--footer {
  margin-block-start: var(--ui-space-sm);
}

.example-actions--footer > output {
  flex: 1 1 12rem;
  min-inline-size: 0;
  margin: 0;
  padding: 0;
  border: 0;
  color: var(--ui-color-text-muted);
  font-size: var(--ui-font-size-body-sm);
  font-variant-numeric: tabular-nums;
}
</style>
