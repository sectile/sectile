<script setup lang="ts">
import { createDataTableComponents, useDataTable } from "@connextable/ui";

const users = [
  { kind: "leaf", id: "1", cells: { name: "민지", team: "디자인" } },
  { kind: "leaf", id: "2", cells: { name: "서준", team: "개발" } },
] as const;

function readNameFilter(filters: readonly { id: string; value?: unknown }[]) {
  return String(filters.find(filter => filter.id === "name-search")?.value ?? "");
}

const table = useDataTable({
  source: (request) => {
    const query = readNameFilter(request.query.filters);
    const rows = users.filter((row) => row.cells.name.includes(query));
    return {
      ...request,
      rows,
      viewRevision: request.requestID,
      matchingLeafCount: { kind: "known", value: rows.length },
      visibleRowCount: { kind: "known", value: rows.length },
      columnSchema: { revision: request.columnSchemaRevision, columns: [{ id: "name" }, { id: "team" }], headers: [] },
      removedRowIDs: [],
    };
  },
});
const DataTable = createDataTableComponents(table);
</script>

<template>
  <DataTable.Provider>
    <DataTable.Root>
      <DataTable.Caption>사용자</DataTable.Caption>
      <DataTable.Header>
        <DataTable.HeaderRow>
          <DataTable.ColumnHeader column="name" v-slot="{ query }">
            <div class="example-column-heading">
              <span class="example-column-heading__label">이름</span>
              <div class="example-column-heading__actions">
                <UITabularFilterPopover
                  label="이름 필터"
                  :value="readNameFilter(query.filters)"
                  v-slot="{ value }"
                >
                  <DataTable.FilterControl
                    scope="column"
                    column="name"
                    id="name-search"
                    predicate="contains"
                    aria-label="이름 검색"
                    placeholder="이름 입력"
                    class="ui-field-control"
                    data-ui-control-size="sm"
                    :value="value"
                  />
                </UITabularFilterPopover>
              </div>
            </div>
          </DataTable.ColumnHeader>
          <DataTable.ColumnHeader column="team">팀</DataTable.ColumnHeader>
        </DataTable.HeaderRow>
      </DataTable.Header>
      <DataTable.Body>
        <template #default="{ row }">
          <DataTable.Cell column="name">{{ row.cells.name }}</DataTable.Cell>
          <DataTable.Cell column="team">{{ row.cells.team }}</DataTable.Cell>
        </template>
        <template #empty>
          <tr><td class="ui-tabular-empty" colspan="2">일치하는 사용자가 없습니다.</td></tr>
        </template>
      </DataTable.Body>
    </DataTable.Root>
  </DataTable.Provider>
</template>

<style scoped>
.example-column-heading,
.example-column-heading__actions {
  display: flex;
  align-items: center;
  gap: var(--ui-space-xs);
}

.example-column-heading,
.example-column-heading__label {
  min-inline-size: 0;
}

.example-column-heading__actions {
  flex: none;
  block-size: 1lh;
}
</style>
