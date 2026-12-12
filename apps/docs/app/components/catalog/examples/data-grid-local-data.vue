<script setup lang="ts">
import { createTableData } from '@sectile/opus'

const tracks = createTableData({
  columns: [
    { id: 'title', label: '곡명' },
    { id: 'artist', label: '아티스트' },
    { id: 'bpm', label: '템포', type: 'number' },
  ],
  rows: [
    { id: 't1', cells: { title: '새벽 두 시의 골목', artist: '해무', bpm: 72 } },
    { id: 't2', cells: { title: '여름밤의 편지', artist: '푸른밤', bpm: 104 } },
    { id: 't3', cells: { title: '비 오는 날의 라디오', artist: '안녕 오월', bpm: 88 } },
    { id: 't4', cells: { title: '마지막 계절의 산책', artist: '달빛 아틀리에', bpm: 126 } },
  ],
})
</script>

<template>
  <UIDataGrid :data="tracks" label="곡 목록" filters copyable lines="grid" />
</template>
