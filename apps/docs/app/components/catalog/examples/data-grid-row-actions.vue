<script setup lang="ts">
import { ref } from 'vue'
import Example from '../sources/data-grid-row-actions.vue'

const labels: Readonly<Record<string, string>> = { send: '메일로 보내기', duplicate: '복제', void: '취소 처리' }
const last = ref<{ rowID: string; actionID: string }>()
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example @action="(rowID, actionID) => { last = { rowID, actionID } }" />
    <template #footer>
      <output aria-live="polite">{{ last ? `${last.rowID}: ${labels[last.actionID]}` : '작업 메뉴에서 항목을 고르세요.' }}</output>
    </template>
  </InternalExample>
</template>
