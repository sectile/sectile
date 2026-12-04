<script setup lang="ts">
import { useOverlay } from "@connextable/ui";
import { computed } from "vue";

type Report = { id: string; name: string };
type ReportDetail = { id: string; label: string; value: string };
const { reports, readReport } = defineProps<{
  reports: readonly Report[];
  readReport: (id: string, signal: AbortSignal) => Promise<readonly ReportDetail[]>;
}>();
const dialog = useOverlay({
  key: (report: Report) => report.id,
  async load(report: Report, { signal }) {
    return { name: report.name, details: await readReport(report.id, signal) };
  },
  messages: { loading: "정산 보고서를 불러오는 중…", error: "보고서를 아직 열 수 없습니다. 잠시 후 다시 시도하세요." },
});
const rows = computed(() => reports.map(report => ({ ...report, action: dialog.bind(() => report) })));
</script>

<template>
  <ul class="example-surface--dialog example-surface--dialog-list" aria-label="11월 정산 보고서" role="list">
    <li v-for="row in rows" :key="row.id" class="example-surface__row">
      <div class="example-surface__context">
        <strong>{{ row.name }}</strong>
        <small>2026년 11월 정산 보고서</small>
      </div>
      <UIButton :action="row.action" variant="outline" size="sm" :label="`${row.name} 보고서 보기`"
        aria-haspopup="dialog">보고서 보기</UIButton>
    </li>
  </ul>
  <UIDialog :controller="dialog" title="11월 정산 보고서">
    <template #body="{ data }">
      <div class="ui-field">
        <strong>{{ data.name }}</strong>
        <UIDescriptionList :items="data.details" density="compact" />
      </div>
    </template>
  </UIDialog>
</template>

<style scoped>
.example-surface--dialog {
  box-sizing: border-box;
  inline-size: min(100%, 32rem);
  min-inline-size: 0;
  border: 1px solid var(--ui-color-divider);
  border-radius: var(--ui-control-radius);
  background: var(--ui-color-surface);
  color: var(--ui-color-text);
}

.example-surface--dialog-list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.example-surface__row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--ui-space-sm) var(--ui-space-md);
  padding: var(--ui-space-md);
}

.example-surface__row + .example-surface__row {
  border-block-start: 1px solid var(--ui-color-divider);
}

.example-surface__context {
  flex: 1 1 11rem;
  min-inline-size: 0;
  overflow-wrap: anywhere;
}

.example-surface__context :is(strong, small, output) {
  display: block;
}

.example-surface__context :is(small, output) {
  color: var(--ui-color-text-muted);
  font-size: var(--ui-font-size-body-sm);
}

.example-surface__context output {
  margin: 0;
  padding: 0;
  border: 0;
  background: transparent;
  font-weight: inherit;
}

.example-surface__details {
  inline-size: 100%;
  min-inline-size: 0;
}
</style>
