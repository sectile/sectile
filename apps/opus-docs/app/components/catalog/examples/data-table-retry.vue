<script setup lang="ts">
import { computed, ref } from "vue";
import { createDataTableComponents, createTabularSource, useActionBinding, useDataTable } from "@connextable/ui";

const failNext = ref(false);
const rows = [
  { kind: "leaf", id: "docs", cells: { service: "문서", status: "정상" } },
  { kind: "leaf", id: "search", cells: { service: "검색", status: "점검 완료" } },
] as const;

const requestedByButton = ref(false);
const table = useDataTable({
  onSourceStatusChange(status) {
    if (status !== "loading") requestedByButton.value = false;
  },
  source: createTabularSource({
    columns: [{ id: "service" }, { id: "status" }],
    source: {
      async read(_request, { signal }) {
        const fail = failNext.value;
        failNext.value = false;
        await new Promise<void>((resolve) => setTimeout(resolve, 400));
        signal.throwIfAborted();
        if (fail) throw new Error("일시적으로 응답하지 않습니다.");
        return { rows };
      },
    },
  }),
});
const Table = createDataTableComponents(table);
const failed = computed(() => table.status.value === "error");

function reload() {
  requestedByButton.value = true;
  table.reload();
}

const requestAgain = useActionBinding({
  pending: () => requestedByButton.value && table.status.value === "loading",
  canInvoke: () => table.status.value !== "loading",
  invoke: reload,
});

function simulateFailure() {
  failNext.value = true;
  reload();
}
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UIButton size="sm" variant="outline" :disabled="table.status.value === 'loading'" @click="simulateFailure">
        오류 재현
      </UIButton>
    </template>
    <Table.Provider>
      <Table.Root aria-label="서비스 상태" :aria-busy="table.status.value === 'loading'">
        <Table.Header>
          <Table.HeaderRow>
            <Table.ColumnHeader column="service">서비스</Table.ColumnHeader>
            <Table.ColumnHeader column="status">상태</Table.ColumnHeader>
          </Table.HeaderRow>
        </Table.Header>
        <Table.Body v-slot="{ row }">
          <Table.Cell column="service">{{ row.cells.service }}</Table.Cell>
          <Table.Cell column="status">{{ row.cells.status }}</Table.Cell>
        </Table.Body>
      </Table.Root>
    </Table.Provider>
    <div class="example-actions example-actions--footer">
      <UIButton size="sm" :variant="failed ? 'solid' : 'outline'" :action="requestAgain">
        {{ failed ? '다시 시도' : '다시 불러오기' }}
      </UIButton>
    </div>
    <template #footer>
      <output aria-live="polite">
        {{ failed ? '불러오지 못했습니다. 마지막 응답을 표시합니다.'
          : table.status.value === 'success' ? '서비스 2개의 최신 응답' : '표를 불러오는 중' }}
      </output>
    </template>
  </PlaygroundExample>
</template>

<style scoped src="../example-actions.css" />
