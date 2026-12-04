<script setup lang="ts">
import { ref, watch } from "vue";
import { createDataTableComponents, createTabularSource, useActionBinding, useDataTable } from "@connextable/ui";

const users = [
  { kind: "leaf", id: "1", cells: { name: "민지", team: "디자인" } },
  { kind: "leaf", id: "2", cells: { name: "서준", team: "개발" } },
] as const;

const requestedByButton = ref(false);

const table = useDataTable({
  onSourceStatusChange(status) {
    if (status !== "loading") requestedByButton.value = false;
  },
  source: createTabularSource({
    columns: [{ id: "name" }, { id: "team" }],
    source: {
      async read(_request, { signal }) {
        await new Promise<void>(resolve => setTimeout(resolve, 700));
        signal.throwIfAborted();
        return { rows: users };
      },
    },
  }),
});

const loaded = defineModel<boolean>("loaded", { default: false });

watch(table.status, status => { loaded.value = status === "success"; }, { immediate: true });

const DataTable = createDataTableComponents(table);

const reload = useActionBinding({
  pending: () => requestedByButton.value && table.status.value === "loading",
  canInvoke: () => table.status.value !== "loading",
  invoke() {
    table.reload();
    requestedByButton.value = true;
  },
});
</script>

<template>
  <DataTable.Provider>
    <DataTable.Root :aria-busy="table.status.value === 'loading'">
      <DataTable.Caption>사용자</DataTable.Caption>
      <DataTable.Header>
        <DataTable.HeaderRow>
          <DataTable.ColumnHeader column="name">이름</DataTable.ColumnHeader>
          <DataTable.ColumnHeader column="team">팀</DataTable.ColumnHeader>
        </DataTable.HeaderRow>
      </DataTable.Header>
      <DataTable.Body v-slot="{ row }">
        <DataTable.Cell column="name">{{ row.cells.name }}</DataTable.Cell>
        <DataTable.Cell column="team">{{ row.cells.team }}</DataTable.Cell>
      </DataTable.Body>
    </DataTable.Root>
  </DataTable.Provider>
  <div class="example-actions example-actions--footer">
    <UIButton size="sm" variant="outline" :action="reload">다시 불러오기</UIButton>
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
