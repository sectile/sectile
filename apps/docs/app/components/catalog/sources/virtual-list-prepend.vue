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
      aria-label="시간순 변경 기록"
      v-bind="listHandlers"
    >
      <template #item="{ value }">변경 기록 {{ value }}</template>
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
  justify-content: end;
  margin-block-start: var(--opus-space-sm);
}
</style>
