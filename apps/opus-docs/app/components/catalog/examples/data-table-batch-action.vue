<script setup lang="ts">
import { computed } from "vue";
import { useDataTable } from "@connextable/ui";
import Example, { initialRows } from "../sources/data-table-batch-action.vue";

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

const selected = computed(() => {
  const selection = table.snapshot.value.state.rowSelection;
  return rows.value.filter(row => selection.kind === "all-matching"
    ? !selection.excludedRowIDs.includes(row.id)
    : selection.rowIDs.includes(row.id));
});
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:removed-i-ds="removedIDs" />
    <template #footer><output aria-live="polite">{{ selected.length }}개 선택, {{ removedIDs.length }}개 보관</output></template>
  </PlaygroundExample>
</template>
