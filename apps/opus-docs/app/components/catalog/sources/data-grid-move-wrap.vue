<script setup lang="ts">
import { createDataGridComponents, useDataGrid } from "@connextable/ui";
import { ArrowLeft, ArrowRight } from "@lucide/vue";
import { computed, watchEffect } from "vue";

const columns = ["web", "app", "partner"] as const;

const labels = { web: "웹", app: "앱", partner: "제휴" };

const rows = [
  { kind: "leaf", id: "morning", cells: { web: 24, app: 18, partner: 6 } },
  { kind: "leaf", id: "noon", cells: { web: 39, app: 28, partner: 12 } },
  { kind: "leaf", id: "evening", cells: { web: 30, app: 32, partner: 8 } },
] as const;

const grid = useDataGrid({
  defaultCursor: { current: { rowID: "morning", columnID: "web" } },
  source: request => ({
    ...request, rows, viewRevision: request.requestID,
    matchingLeafCount: { kind: "known", value: rows.length },
    visibleRowCount: { kind: "known", value: rows.length },
    columnSchema: { revision: request.columnSchemaRevision, columns: columns.map(id => ({ id })), headers: [] },
    removedRowIDs: [],
  }),
});

const cursor = computed(() => grid.snapshot.value.cursor.current);

const columnLabel = defineModel<string>("columnLabel");

watchEffect(() => {
  const id = cursor.value?.columnID;
  columnLabel.value = id === undefined ? undefined : labels[id as keyof typeof labels];
});

const Grid = createDataGridComponents(grid);

function move(direction: "left" | "right") {
  grid.dispatch({ type: "move-cell", direction, boundary: "wrap-axis" });
}
</script>

<template>
  <Grid.Provider>
    <Grid.Root aria-label="채널별 처리 건수">
      <Grid.Header>
        <Grid.HeaderRow>
          <Grid.ColumnHeader v-for="column in columns" :key="column" :column="column">{{ labels[column] }}</Grid.ColumnHeader>
        </Grid.HeaderRow>
      </Grid.Header>
      <Grid.Body v-slot="{ row }">
        <Grid.Cell v-for="column in columns" :key="column" :column="column" data-ui-tabular-numeric
          :aria-current="cursor?.rowID === row.id && cursor.columnID === column ? 'true' : undefined">
          {{ row.cells[column] }}건
        </Grid.Cell>
      </Grid.Body>
    </Grid.Root>
  </Grid.Provider>
  <div class="example-actions example-actions--footer">
    <UIButton size="sm" variant="outline" :icon="ArrowLeft" label="이전 열" @click="move('left')" />
    <UIButton size="sm" variant="outline" :icon="ArrowRight" label="다음 열" @click="move('right')" />
  </div>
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
