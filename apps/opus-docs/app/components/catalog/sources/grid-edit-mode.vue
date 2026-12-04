<script setup lang="ts">
import { defineComponentHandlers } from "@connextable/ui";
import { ref } from "vue";

const rows = [["title-1", "status-1"], ["title-2", "status-2"]];

const values = ref<Record<string, string>>({
  "title-1": "일정 계획", "status-1": "검토 중",
  "title-2": "예약 화면", "status-2": "대기",
});

const draft = ref("");

const feedback = defineModel<string>("feedback", { default: "" });

const gridHandlers = defineComponentHandlers("Grid", {
  "startEdit"({ value: id }) {
    draft.value = values.value[id] ?? "";
    feedback.value = "";
  },
  "commitEdit"({ value: id }) {
    values.value[id] = draft.value;
    feedback.value = "셀 값을 저장했습니다.";
  },
  "cancelEdit"() {
    feedback.value = "편집을 취소했습니다.";
  },
});
</script>

<template>
  <div class="example-surface__bar"><strong>작업 제목과 상태</strong></div>
  <UIGrid :rows="rows" default-highlighted-value="title-1" label="작업 제목과 상태" v-bind="gridHandlers">
    <UIGridRow v-for="(row, index) in rows" :key="row[0]">
      <UIGridCell v-for="(id, column) in row" :key="id" :value="id" v-slot="cell">
        <UIGridEditor v-if="cell.highlighted && cell.editMode === 'editing'" v-model="draft"
          :aria-label="`${index + 1}행 ${column === 0 ? '제목' : '상태'}`"
          :placeholder="column === 0 ? '예: 예약 화면' : '예: 검토 중'" />
        <span :style="{ visibility: cell.highlighted && cell.editMode === 'editing' ? 'hidden' : undefined }">
          {{ values[id] || '빈 셀' }}
        </span>
      </UIGridCell>
    </UIGridRow>
  </UIGrid>
</template>

<style scoped>
.example-surface {
  --example-surface-padding: var(--ui-space-sm);
  --example-surface-radius: var(--ui-radius-lg);
  --example-inner-radius: max(0px, calc(var(--example-surface-radius) - 1px - var(--example-surface-padding)));
  --ui-tabular-radius: var(--example-inner-radius);
  --ui-virtual-radius: var(--example-inner-radius);

  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--example-surface-padding);
  min-inline-size: 0;
  padding: var(--example-surface-padding);
  border: 1px solid var(--ui-color-divider);
  border-radius: var(--example-surface-radius);
  background: var(--ui-color-surface-readonly);
}

.example-surface__bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--ui-space-sm) var(--ui-space-md);
  min-block-size: var(--ui-control-height-small);
  padding-inline: var(--ui-space-xs);
  font-size: var(--ui-font-size-body-sm);
}

.example-surface__bar > output {
  margin: 0;
  padding: 0;
  border: 0;
  color: var(--ui-color-text-muted);
  font-variant-numeric: tabular-nums;
}
</style>
