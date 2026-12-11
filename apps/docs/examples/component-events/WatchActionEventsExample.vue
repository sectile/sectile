<script setup lang="ts">
import type { AsyncActionStatusChange } from '@sectile/opus'
import { computed, ref, shallowRef } from 'vue'

const props = defineProps<{ failPreparation?: boolean }>()
const emit = defineEmits<{
  trace: [step: 'start' | 'succeeded' | 'failed' | 'canceled' | 'target', detail: string]
  'trace-reset': []
}>()

const options = [
  { value: 'summary', label: '요약 보고서' },
  { value: 'detail', label: '상세 보고서' },
]

const selected = ref('summary')
const latest = shallowRef<AsyncActionStatusChange<string>>()
const report = computed(() => {
  const change = latest.value
  if (change?.current === 'succeeded') return change.detail.result
})
defineExpose({ report })

function observe(target: string, change: AsyncActionStatusChange<string>) {
  if (target !== selected.value) return
  latest.value = change
  const status = `${change.previous} → ${change.current} (${change.reason})`
  if (change.current === 'succeeded') emit('trace', change.reason, `${status} / ${change.detail.result}`)
  else if (change.current === 'failed') emit('trace', change.reason, `${status} / ${String(change.detail.error)}`)
  else emit('trace', change.reason, status)
}

function selectTarget(value: string) {
  if (value === selected.value) return
  latest.value = undefined
  selected.value = value
  emit('trace-reset')
  emit('trace', 'target', `${value} / 이벤트 기록과 결과 표시를 비움`)
}

async function prepareReport(title: string, { signal }: { signal: AbortSignal }) {
  const fail = props.failPreparation
  await new Promise(resolve => setTimeout(resolve, 1500))
  signal.throwIfAborted()
  if (fail) throw new Error('보고서 준비에 실패했습니다.')
  return `${title}.txt`
}
</script>

<template>
  <div class="opus-field action-events">
    <UIRadioGroup :model-value="selected" :options="options" label="구독할 작업" orientation="horizontal" @update:model-value="selectTarget" />
    <div class="opus-field">
      <UIAsyncAction :work="prepareReport" @status-change="change => observe('summary', change)" v-slot="{ state, run, cancel }">
        <div class="action-events__buttons">
          <UIButton size="sm" variant="outline" :loading="state.status === 'pending'" @click="run('요약 보고서')">요약 준비</UIButton>
          <UIButton size="sm" variant="ghost" :disabled="state.status !== 'pending'" @click="cancel()">요약 취소</UIButton>
        </div>
      </UIAsyncAction>
      <UIAsyncAction :work="prepareReport" @status-change="change => observe('detail', change)" v-slot="{ state, run, cancel }">
        <div class="action-events__buttons">
          <UIButton size="sm" variant="outline" :loading="state.status === 'pending'" @click="run('상세 보고서')">상세 준비</UIButton>
          <UIButton size="sm" variant="ghost" :disabled="state.status !== 'pending'" @click="cancel()">상세 취소</UIButton>
        </div>
      </UIAsyncAction>
    </div>
  </div>
</template>

<style scoped>
.action-events { inline-size: min(100%, 26rem); }

.action-events__buttons {
  display: flex;
  flex-wrap: wrap;
  gap: var(--opus-space-xs);
}
</style>
