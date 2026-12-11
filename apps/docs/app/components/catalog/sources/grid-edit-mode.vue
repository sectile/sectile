<script setup lang="ts">
import { defineComponentHandlers } from '@sectile/opus'
import { ref } from 'vue'

const rows = [['title-1', 'status-1'], ['title-2', 'status-2']]

const values = ref<Record<string, string>>({
  'title-1': '일정 계획', 'status-1': '검토 중',
  'title-2': '예약 화면', 'status-2': '대기',
})

const draft = ref('')

const feedback = defineModel<string>('feedback', { default: '' })

const gridHandlers = defineComponentHandlers('Grid', {
  'editStart'(id) {
    draft.value = values.value[id] ?? ''
    feedback.value = ''
  },
  'editCommit'(id) {
    values.value[id] = draft.value
    feedback.value = '셀 값을 저장했습니다.'
  },
  'editCancel'() {
    feedback.value = '편집을 취소했습니다.'
  },
})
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
