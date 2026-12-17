<script setup lang="ts">
import { useTemplateRef } from 'vue'

const scrollport = useTemplateRef<HTMLElement>('scrollport')
const editors = ['김서연', '이준호', '박지민', '최유진', '정민수']
const edits = ['요금표 수정', '첨부 파일 교체', '검토 의견 반영', '담당자 변경', '공개 범위 변경', '제목 수정', '본문 수정']

// Newest first: the latest edit was at 18:00 on December 14, 2026, and each older one 23 minutes before.
const rows = Array.from({ length: 500 }, (_, index) => {
  const time = new Date(Date.UTC(2026, 11, 14, 18) - index * 23 * 60_000)
  const minutes = String(time.getUTCMinutes()).padStart(2, '0')
  return {
    id: index + 1,
    label: `${time.getUTCMonth() + 1}월 ${time.getUTCDate()}일 ${time.getUTCHours()}:${minutes} ${editors[index * 3 % editors.length]}, ${edits[index % edits.length]}`,
  }
})
</script>

<template>
  <section ref="scrollport" data-opus-virtual-scrollport aria-label="변경 기록" tabindex="0">
    <p data-opus-virtual-scrollport-title>최근 변경 기록</p>
    <UIVirtualList
      v-if="scrollport"
      :items="rows"
      :get-i-d="row => row.id"
      :scrollport="scrollport"
      :item-size="40"
    >
      <template #item="{ value }">{{ value.label }}</template>
    </UIVirtualList>
  </section>
</template>
