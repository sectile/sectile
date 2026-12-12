<script setup lang="ts">
import { ref } from 'vue'
import Example from '../sources/data-grid-row-actions.vue'

const labels: Readonly<Record<string, string>> = { queue: '다음에 재생', save: '내 보관함에 담기', hide: '이 곡 숨기기' }
const titles: Readonly<Record<string, string>> = { 'track-0001': '늦가을의 노래', 'track-0002': '우리가 걷던 거리', 'track-0003': '새벽 두 시의 골목' }
const last = ref<{ rowID: string; actionID: string }>()
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example @action="(rowID, actionID) => { last = { rowID, actionID } }" />
    <template #footer>
      <output aria-live="polite">{{ last ? `${titles[last.rowID]}: ${labels[last.actionID]}` : '작업 메뉴에서 항목을 고르세요.' }}</output>
    </template>
  </InternalExample>
</template>
