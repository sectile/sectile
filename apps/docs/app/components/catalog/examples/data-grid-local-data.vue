<script setup lang="ts">
import { createTableData } from '@sectile/opus'

const tasks = createTableData({
  columns: [
    { id: 'task', label: '작업' },
    { id: 'owner', label: '담당자' },
    { id: 'hours', label: '예상 시간', type: 'number' },
  ],
  rows: [
    { id: 'task-1', cells: { task: '시안 검토', owner: '민지', hours: 3 } },
    { id: 'task-2', cells: { task: '접근성 검사', owner: '서준', hours: 5 } },
    { id: 'task-3', cells: { task: '릴리스 노트', owner: '지우', hours: 2 } },
    { id: 'task-4', cells: { task: '성능 측정', owner: '다현', hours: 8 } },
  ],
})
</script>

<template>
  <UIDataGrid :data="tasks" label="작업 목록" filters copyable lines="grid" />
</template>
