<script setup lang="ts">
import { defineComponentHandlers } from '@sectile/opus'
import { ref } from 'vue'

const emit = defineEmits<{ trace: [step: 'open' | 'request' | 'complete', detail: string] }>()
const closedCount = ref(0)
const dialogHandlers = defineComponentHandlers('Dialog', {
  'openChangeRequest'(details) {
    emit('trace', details.open ? 'open' : 'request', details.open ? '열기 요청' : `닫기 요청 / reason: ${details.reason}`)
  },
  'afterClose'() {
    closedCount.value++
    emit('trace', 'complete', `닫기 완료 ${closedCount.value}회`)
  },
})
</script>

<template>
  <UIDialog v-bind="dialogHandlers" title="대화상자 이벤트">
    <template #trigger><UIButton size="sm">대화상자 열기</UIButton></template>
    <template #body><WireframePlaceholder block size="lg" /></template>
  </UIDialog>
</template>
