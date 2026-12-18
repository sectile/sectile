<script lang="ts">
const editors = ['김서연', '이준호', '박지민', '최유진', '정민수']

const edits = ['요금표 수정', '첨부 파일 교체', '검토 의견 반영', '담당자 변경', '공개 범위 변경', '제목 수정', '본문 수정', '새 버전 게시']

// Record 1 is the oldest edit; each later record comes 47 minutes after the one before it.
export function recordOf(id: number) {
  const time = new Date(Date.UTC(2026, 10, 30, 9) + (id - 1) * 47 * 60_000)
  const minutes = String(time.getUTCMinutes()).padStart(2, '0')
  return {
    time: `${time.getUTCMonth() + 1}월 ${time.getUTCDate()}일 ${time.getUTCHours()}:${minutes}`,
    editor: editors[id * 3 % editors.length]!,
    edit: edits[id % edits.length]!,
  }
}
</script>

<script setup lang="ts">
import { defineComponentHandlers } from '@sectile/opus'
import { computed } from 'vue'

const olderCount = defineModel<number>('olderCount', { default: 0 })

const rows = computed(() => Array.from({ length: 120 + olderCount.value }, (_, index) => 101 - olderCount.value + index))

const firstVisible = defineModel<string | number>('firstVisible')

const listHandlers = defineComponentHandlers('VirtualList', {
  planChange({ placements }) {
    firstVisible.value = placements.find(item => item.visible)?.id
  },
})
</script>

<template>
  <div>
    <UIVirtualList
      :items="rows"
      :get-i-d="id => id"
      :item-size="40"
      :initial-viewport="{ x: 0, y: 0, width: 724, height: 286 }"
      aria-label="시간순 변경 기록"
      v-bind="listHandlers"
    >
      <template #item="{ value }">{{ recordOf(value).time }} {{ recordOf(value).editor }}, {{ recordOf(value).edit }}</template>
    </UIVirtualList>
    <div class="history-actions">
      <UIButton size="sm" variant="outline" :disabled="olderCount === 100" @click="olderCount += 10">
        이전 기록 10개 추가
      </UIButton>
    </div>
  </div>
</template>

<style scoped>
.history-actions {
  display: flex;
  margin-block-start: var(--opus-space-sm);
}
</style>
