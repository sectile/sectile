<script lang="ts">
export const rowCount = 50_000
</script>

<script setup lang="ts">
import { defineComponentHandlers } from '@sectile/opus'

const rows = Array.from({ length: rowCount }, (_, index) => index + 1)

const visible = defineModel<{ first: number; last: number; rendered: number }>('visible', {
  default: () => ({ first: 1, last: 1, rendered: 0 }),
})

const documents = ['주간 회의록', '배포 체크리스트', '요금 정책', '온보딩 안내', '장애 보고서', '디자인 가이드', '분기 계획']

const changes = ['게시', '담당자 변경', '검토 완료', '일정 등록', '수정']

const editors = ['김서연', '이준호', '박지민', '최유진', '정민수', '한지우']

// Newest first: change 1 happened at 18:00 on December 14, 2026, and each older one 7 minutes before.
function activityOf(id: number) {
  const time = new Date(Date.UTC(2026, 11, 14, 18) - (id - 1) * 7 * 60_000)
  const minutes = String(time.getUTCMinutes()).padStart(2, '0')
  return {
    title: `${documents[id % documents.length]} ${changes[id % changes.length]}`,
    detail: `${editors[id * 5 % editors.length]}, ${time.getUTCMonth() + 1}월 ${time.getUTCDate()}일 ${time.getUTCHours()}:${minutes}`,
  }
}

const listHandlers = defineComponentHandlers('VirtualList', {
  planChange({ placements }) {
    const onScreen = placements.filter(item => item.visible)
    if (!onScreen.length) return
    visible.value = {
      first: Number(onScreen[0]?.id),
      last: Number(onScreen.at(-1)?.id),
      rendered: placements.length,
    }
  },
})
</script>

<template>
  <div class="example-surface">
    <UIVirtualList
      :items="rows"
      :get-i-d="id => id"
      :item-size="48"
      :initial-viewport="{ x: 0, y: 0, width: 706, height: 286 }"
      :overscan="84"
      role="region"
      tabindex="0"
      aria-label="변경 기록 5만 건"
      v-bind="listHandlers"
    >
      <template #item="{ value }">
        <span class="activity-row">
          <strong class="example-label__name">{{ activityOf(value).title }}</strong>
          <span class="activity-row__detail">{{ activityOf(value).detail }}</span>
        </span>
      </template>
    </UIVirtualList>
  </div>
</template>

<style scoped>
.activity-row {
  display: flex;
  flex: 1;
  align-items: center;
  justify-content: space-between;
  gap: var(--opus-space-sm);
}

.activity-row__detail {
  color: var(--opus-color-text-muted);
  font-variant-numeric: tabular-nums;
}
</style>

<style scoped>
:where(.example-label__name) {
  font-weight: 650;
}

</style>

<style scoped>
.example-surface {
  --example-surface-padding: var(--opus-space-sm);
  --example-surface-radius: var(--opus-radius-lg);

  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--example-surface-padding);
  min-inline-size: 0;
  padding: var(--example-surface-padding);
  border: 1px solid var(--opus-color-divider);
  border-radius: var(--example-surface-radius);
  background: var(--opus-color-surface-readonly);
}

</style>
