<script setup lang="ts">
import { createTableData } from '@sectile/opus'

const loans = createTableData({
  columns: [
    { id: 'title', label: '도서', sortable: false },
    { id: 'status', label: '대출 상태', sortable: false },
    { id: 'loanCount', label: '누적 대출', align: 'end', sortable: false },
    { id: 'dueDate', label: '반납 예정일', align: 'end', sortable: false },
  ],
  rows: [
    { id: '813.7-김66ㅅ', cells: { title: '새벽의 도서관', status: 'loaned', loanCount: 1840, dueDate: '2026-12-21' } },
    { id: '004.6-박12ㄷ', cells: { title: '데이터로 보는 우리 동네', status: 'available', loanCount: 62, dueDate: null } },
    { id: '911.05-이47ㅈ', cells: { title: '조선 시장 상인의 장부', status: 'reserved', loanCount: 415, dueDate: '2026-12-18' } },
  ],
})

const status = {
  available: { label: '대출 가능', tone: 'success' },
  loaned: { label: '대출 중', tone: 'neutral' },
  reserved: { label: '예약 있음', tone: 'warning' },
} as const
const number = new Intl.NumberFormat('ko-KR')
const date = new Intl.DateTimeFormat('ko-KR', { dateStyle: 'medium', timeZone: 'UTC' })
</script>

<template>
  <div data-opus-tabular-scroll tabindex="0" role="region" aria-label="도서 대출 현황 표 스크롤 영역">
    <UIDataTable :data="loans" class="loans" label="도서 대출 현황" data-opus-tabular-striped>
      <template #cell="{ columnID, row, value }">
        <span v-if="columnID === 'title'" class="example-label">
          <span class="example-label__text">
            <strong>{{ value }}</strong>
            <span class="example-label__detail">{{ row.id }}</span>
          </span>
        </span>
        <UIBadge dot v-else-if="columnID === 'status'" :tone="status[value].tone">
          {{ status[value].label }}
        </UIBadge>
        <span v-else-if="columnID === 'loanCount'" data-opus-tabular-numeric>
          {{ number.format(value) }}회
        </span>
        <time v-else-if="value !== null" :datetime="value">
          {{ date.format(new Date(value)) }}
        </time>
        <span v-else>서가에 있음</span>
      </template>
    </UIDataTable>
  </div>
</template>

<style scoped>
.loans {
  min-inline-size: 32rem;
}
</style>

<style scoped>
.example-label {
  display: inline-flex;
  align-items: center;
  gap: var(--opus-space-sm);
  min-inline-size: 0;
}

.example-label__text {
  display: inline-flex;
  align-items: baseline;
  gap: var(--opus-space-sm);
  min-inline-size: 0;
  white-space: nowrap;
}

:where(.example-label strong) {
  font-weight: 650;
}

.example-label__detail {
  color: var(--opus-color-text-muted);
  font-size: var(--opus-font-size-metadata);
}
</style>
