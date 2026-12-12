<script setup lang="ts">
import { createTableData } from '@sectile/opus'
import { computed } from 'vue'

// The presets only change which columns show, so none of them needs a sort button.
const column = {
  callNumber: { id: 'callNumber', label: '청구기호', sortable: false },
  title: { id: 'title', label: '도서명', sortable: false },
  branch: { id: 'branch', label: '소장 도서관', sortable: false },
  category: { id: 'category', label: '분류', sortable: false },
  status: { id: 'status', label: '대출 상태', sortable: false },
  dueDate: { id: 'dueDate', label: '반납 예정일', sortable: false },
  loanCount: { id: 'loanCount', label: '누적 대출', align: 'end', sortable: false },
} as const

const shelfColumns = [column.callNumber, column.title, column.category, column.branch]

const loanColumns = [column.title, column.status, column.dueDate, column.loanCount]

const rows = [
  { id: 'b1', cells: { callNumber: '813.7-김66ㅅ', title: '새벽의 도서관', branch: '중앙도서관', category: '문학', status: '대출 중', dueDate: '2026-12-21', loanCount: 184 } },
  { id: 'b2', cells: { callNumber: '004.6-박12ㄷ', title: '데이터로 보는 우리 동네', branch: '동백분관', category: '기술과학', status: '대출 가능', dueDate: '', loanCount: 62 } },
  { id: 'b3', cells: { callNumber: '911.05-이47ㅈ', title: '조선 시장 상인의 장부', branch: '솔숲어린이도서관', category: '역사', status: '예약 있음', dueDate: '2026-12-18', loanCount: 41 } },
  { id: 'b4', cells: { callNumber: '510.2-한31ㅊ', title: '처음 배우는 제빵', branch: '한빛분관', category: '기술과학', status: '대출 중', dueDate: '2026-12-24', loanCount: 97 } },
  { id: 'b5', cells: { callNumber: '814.6-윤08ㄱ', title: '골목길 지도 읽기', branch: '물빛분관', category: '문학', status: '대출 가능', dueDate: '', loanCount: 233 } },
]

const view = defineModel<string>('view', { default: 'shelf' })

const data = computed(() => createTableData({
  columns: view.value === 'loan' ? loanColumns : shelfColumns,
  rows,
}))
</script>

<template>
  <div class="example-surface">
    <div class="example-surface__bar"><strong>이번 주 신착 도서</strong></div>
    <div data-opus-tabular-scroll tabindex="0" role="region" aria-label="신착 도서 스크롤 영역">
      <UIDataTable :data="data" class="new-books" label="신착 도서" />
    </div>
  </div>
</template>

<style scoped>
.new-books {
  min-inline-size: 28rem;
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

.example-surface__bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--opus-space-sm) var(--opus-space-md);
  min-block-size: var(--opus-control-height-small);
  padding-inline: var(--opus-space-xs);
  font-size: var(--opus-font-size-body-sm);
}
</style>
