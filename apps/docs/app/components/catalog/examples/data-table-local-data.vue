<script setup lang="ts">
import { createTableData } from '@sectile/opus'
import { ref } from 'vue'

const members = createTableData({
  columns: [
    { id: 'name', label: '이름', pin: 'start' },
    { id: 'team', label: '팀', filterOptions: [{ value: '디자인', label: '디자인' }, { value: '개발', label: '개발' }, { value: '운영', label: '운영' }], filterMultiple: true },
    { id: 'score', label: '점수', type: 'number' },
    { id: 'joined', label: '합류일', type: 'date' },
    { id: 'active', label: '활동 중', type: 'boolean' },
  ],
  rows: Array.from({ length: 23 }, (_, index) => ({
    id: `member-${index + 1}`,
    cells: {
      name: `${['민지', '서준', '지우', '다현', '하윤', '도윤'][index % 6]}${index + 1}`,
      team: ['디자인', '개발', '운영'][index % 3]!,
      score: (index * 37) % 101,
      joined: `2025-${String((index % 12) + 1).padStart(2, '0')}-${String((index % 27) + 1).padStart(2, '0')}`,
      active: index % 4 !== 0,
    },
  })),
})

const selected = ref<readonly string[]>([])
</script>

<template>
  <div data-opus-tabular-scroll tabindex="0" role="region" aria-label="구성원 표 스크롤 영역">
    <UIDataTable
      v-model:selected="selected"
      :data="members"
      label="구성원"
      :page-size="8"
      filters
      column-menu
      exportable
      export-file-name="members"
      selection-mode="multiple"
      lines="columns"
    />
  </div>
  <p>선택한 행 {{ selected.length }}개</p>
</template>
