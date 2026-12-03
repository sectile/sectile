<script setup lang="ts">
import { createDataTableComponents, createTabularSource, useDataTable } from "@connextable/ui";

const total = 37;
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
</script>

<template>
  <Table.Provider v-slot="{ accessState, rows }">
    <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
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
      <template #footer v-if="accessState.kind === 'page'">
        <output aria-live="polite">전체 {{ total }}건 중 {{ rows[0]?.id }}–{{ rows.at(-1)?.id }}번 표시</output>
      </template>
    </PlaygroundExample>
  </Table.Provider>
</template>

<style scoped src="../example-surface.css" />
