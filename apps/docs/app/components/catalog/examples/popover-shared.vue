<script setup lang="ts">
import { Columns3, List } from '@lucide/vue'
import { ref } from 'vue'

const density = ref('normal')
const visibleColumns = ref(['status', 'owner'])
const densities = [
  { value: 'normal', label: '기본' },
  { value: 'compact', label: '촘촘하게' },
]
const columns = [
  { value: 'status', label: '작업 상태' },
  { value: 'owner', label: '담당자' },
  { value: 'updated', label: '마지막 수정 시각' },
]
</script>

<template>
  <UISharedPopover label="작업 목록 보기 설정" align="start">
    <template #default="{ trigger }">
      <div class="view-controls">
        <UIButton v-bind="trigger('density')" :icon="List" variant="outline">행 간격</UIButton>
        <UIButton v-bind="trigger('columns')" :icon="Columns3" variant="outline">표시할 열</UIButton>
      </div>
    </template>
    <template #content="{ value, close }">
      <UIPopoverTitle>{{ value === 'density' ? '행 간격' : '표시할 열' }}</UIPopoverTitle>
      <UIRadioGroup v-if="value === 'density'" v-model="density" :options="densities" aria-label="행 간격" />
      <UICheckboxGroup v-else v-model="visibleColumns" :options="columns" label="표시할 열" />
      <UIButton class="view-controls__done" variant="ghost" size="sm" @click="close">완료</UIButton>
    </template>
  </UISharedPopover>
</template>

<style scoped>
.view-controls {
  display: flex;
  flex-wrap: wrap;
  gap: var(--opus-space-sm);
}

.view-controls__done {
  display: flex;
  margin-block-start: var(--opus-space-sm);
  margin-inline-start: auto;
}
</style>
