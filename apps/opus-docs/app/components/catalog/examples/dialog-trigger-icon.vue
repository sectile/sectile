<script setup lang="ts">
import { ClipboardList } from "@lucide/vue";

const activity = [
  { id: "approved", label: "12월 2일 14:20", value: "박민서 님이 월간 정산을 승인했습니다." },
  { id: "review", label: "12월 2일 11:05", value: "김지우 님이 보류 거래 2건을 검토했습니다." },
  { id: "created", label: "12월 1일 09:10", value: "11월 정산 보고서가 생성됐습니다." },
];
</script>

<template>
  <div class="example-surface--dialog example-surface__row">
    <div class="example-surface__context">
      <strong>11월 판매 정산</strong>
      <small>최근 활동은 12월 2일 정산 승인입니다.</small>
    </div>
    <UIDialog trigger-label="활동 기록 보기" :trigger-icon="ClipboardList" title="11월 판매 정산 활동 기록">
      <template #body><UIDescriptionList :items="activity" density="compact" /></template>
    </UIDialog>
  </div>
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
