<script setup lang="ts">
import { createTableData } from '@sectile/opus'
import { ref } from 'vue'

const titles = ['새벽의 도서관', '골목길 지도 읽기', '바다를 건너는 새', '느리게 걷는 계절', '달빛 아래의 수학', '처음 배우는 제빵']

const books = createTableData({
  columns: [
    { id: 'title', label: '도서명', pin: 'start' },
    { id: 'category', label: '분류', filterOptions: [{ value: '문학', label: '문학' }, { value: '역사', label: '역사' }, { value: '기술과학', label: '기술과학' }], filterMultiple: true },
    { id: 'loanCount', label: '누적 대출', type: 'number' },
    { id: 'acquired', label: '입수일', type: 'date' },
    { id: 'available', label: '대출 가능', type: 'boolean' },
  ],
  rows: Array.from({ length: 23 }, (_, index) => ({
    id: `book-${index + 1}`,
    cells: {
      title: `${titles[index % titles.length]} ${Math.floor(index / titles.length) + 1}권`,
      category: ['문학', '역사', '기술과학'][index % 3]!,
      loanCount: (index * 37) % 101,
      acquired: `2025-${String((index % 12) + 1).padStart(2, '0')}-${String((index % 27) + 1).padStart(2, '0')}`,
      available: index % 4 !== 0,
    },
  })),
})

const selected = ref<readonly string[]>([])
</script>

<template>
  <div data-opus-tabular-scroll tabindex="0" role="region" aria-label="도서 표 스크롤 영역">
    <UIDataTable
      v-model:selected="selected"
      :data="books"
      label="도서"
      :page-size="8"
      filters
      column-menu
      exportable
      export-file-name="books"
      selection-mode="multiple"
      lines="columns"
    />
  </div>
  <p>선택한 도서 {{ selected.length }}권</p>
</template>
