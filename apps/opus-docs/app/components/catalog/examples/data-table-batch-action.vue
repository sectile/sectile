<script setup lang="ts">
import { computed, watch } from "vue";
import { Archive } from "@lucide/vue";
import { defineComponentHandlers, createDataTableComponents, useDataTable } from "@connextable/ui";

const initialRows = ["오류 추적", "검색 리뉴얼", "분석 이벤트", "접근성 점검"].map((name, index) => ({
  id: String(index + 1), kind: "leaf" as const, cells: { select: null, name },
}));
const removedIDs = defineModel<readonly string[]>("removedIDs", { default: () => [] });
const rows = computed(() => initialRows.filter(row => !removedIDs.value.includes(row.id)));
const table = useDataTable({
  source: request => ({
    ...request, rows: rows.value, viewRevision: request.requestID,
    matchingLeafCount: { kind: "known", value: rows.value.length },
    visibleRowCount: { kind: "known", value: rows.value.length },
    columnSchema: { revision: request.columnSchemaRevision, columns: [{ id: "select" }, { id: "name" }], headers: [] },
    removedRowIDs: removedIDs.value,
  }),
});
watch(rows, () => table.reload());
const Table = createDataTableComponents(table);
const selected = computed(() => {
  const selection = table.snapshot.value.state.rowSelection;
  return rows.value.filter(row => selection.kind === "all-matching"
    ? !selection.excludedRowIDs.includes(row.id)
    : selection.rowIDs.includes(row.id));
});

const archiveHandlers = defineComponentHandlers("Button", {
  onClick() {
    removedIDs.value = [...removedIDs.value, ...selected.value.map(row => row.id)];
    table.dispatch({ type: "set-row-selection", selection: { kind: "explicit-rows", rowIDs: [] } });
  },
});
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <div class="example-surface__bar">
      <UIButton :icon="Archive" size="sm" :disabled="!selected.length" v-bind="archiveHandlers">선택 항목 보관
      </UIButton>
    </div>
    <Table.Provider>
      <Table.Root aria-label="보관할 프로젝트">
        <Table.Header>
          <Table.HeaderRow>
            <Table.ColumnHeader column="select">
              <Table.BulkSelectionControl :target="{ kind: 'all-matching' }" aria-label="프로젝트 모두 선택" />
            </Table.ColumnHeader>
            <Table.ColumnHeader column="name">프로젝트</Table.ColumnHeader>
          </Table.HeaderRow>
        </Table.Header>
        <Table.Body manual v-slot="{ rows: currentRows }">
          <UITabularRows>
            <Table.Row v-for="row in currentRows" :key="row.id" :row-i-d="row.id">
              <Table.Cell :row-i-d="row.id" column="select">
                <Table.SelectionControl :row-i-d="row.id" name="projects" :value="row.id" :aria-label="`${row.cells.name} 선택`" />
              </Table.Cell>
              <Table.Cell :row-i-d="row.id" column="name" data-ui-tabular-primary>{{ row.cells.name }}</Table.Cell>
            </Table.Row>
          </UITabularRows>
        </Table.Body>
      </Table.Root>
    </Table.Provider>
    <template #footer><output aria-live="polite">{{ selected.length }}개 선택, {{ removedIDs.length }}개 보관</output></template>
  </PlaygroundExample>
</template>

<style scoped src="../example-surface.css" />
