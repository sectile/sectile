<script setup lang="ts">
import { defineComponentHandlers } from '@sectile/opus'
import { ref } from 'vue'

const emit = defineEmits<{ trace: [step: 'open' | 'request' | 'close' | 'complete', detail: string] }>()
const open = ref(false)
const closedCount = ref(0)
const dialogHandlers = defineComponentHandlers('Dialog', {
  'update:open'(visible) {
    open.value = visible
    emit('trace', visible ? 'open' : 'close', visible ? 'true / 열림' : 'false / 닫힘')
  },
  'openChangeRequest'(details) {
    if (!details.open) emit('trace', 'request', `reason: ${details.reason}`)
  },
  'afterClose'() {
    closedCount.value++
    emit('trace', 'complete', `닫기 완료 ${closedCount.value}회`)
  },
})
</script>

<template>
  <UIDialog :open="open" v-bind="dialogHandlers" title="대화상자 이벤트">
    <template #trigger><UIButton size="sm">대화상자 열기</UIButton></template>
    <template #body><WireframePlaceholder block size="lg" /></template>
  </UIDialog>
</template>
