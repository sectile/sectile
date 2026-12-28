<script setup lang="ts">
import { computed } from 'vue'
import type { IntervalActionTrigger } from '@sectile/opus'

const { connectServer } = defineProps<{ connectServer: () => Promise<unknown> }>()

const recoveredBy = defineModel<IntervalActionTrigger>()
const error = defineModel<string>('error', { default: '' })
const paused = computed(() => !error.value || Boolean(recoveredBy.value))

async function connect(trigger: IntervalActionTrigger) {
  await connectServer()
  error.value = ''
  recoveredBy.value = trigger
}

function showError(reason: unknown) {
  error.value = reason instanceof Error ? reason.message : '연결을 확인해 주세요.'
}
</script>

<template>
  <UIIntervalActionButton v-slot="{ nextIn }" :interval="5" :run="connect" :paused :disabled="Boolean(recoveredBy)"
    variant="solid" @error="showError">
    서버 다시 연결
    <span v-if="nextIn !== null" aria-hidden="true">{{ nextIn }}초 후 자동 재시도</span>
  </UIIntervalActionButton>
</template>
