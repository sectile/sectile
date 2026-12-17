<script setup lang="ts">
import type { AsyncActionStatusChange } from '@sectile/opus'
import { computed, ref, shallowRef } from 'vue'

const props = defineProps<{ failPreparation?: boolean }>()
const emit = defineEmits<{
  trace: [step: 'start' | 'succeeded' | 'failed' | 'canceled' | 'target', detail: string]
  'trace-reset': []
}>()

const reports = [
  { value: 'summary', label: '요약 보고서' },
  { value: 'detail', label: '상세 보고서' },
]
const statuses = { idle: '대기', pending: '준비 중', succeeded: '완료', failed: '실패' }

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
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', abort)
      resolve()
    }, 1500)
    function abort() {
      clearTimeout(timer)
      reject(signal.reason)
    }
    if (signal.aborted) abort()
    else signal.addEventListener('abort', abort, { once: true })
  })
  if (fail) throw new Error('보고서 준비에 실패했습니다.')
  return `${title}.txt`
}
</script>

<template>
  <div class="opus-field action-events">
    <UIRadioGroup :model-value="selected" :options="reports" label="이벤트를 받을 보고서" orientation="horizontal" @update:model-value="selectTarget" />
    <div class="action-events__reports">
      <UIAsyncAction v-for="report in reports" :key="report.value" :work="prepareReport"
        @status-change="change => observe(report.value, change)" v-slot="{ state, run, cancel }">
        <div class="action-events__report" role="group" :aria-label="report.label" :data-selected="selected === report.value || undefined">
          <div class="action-events__title">
            <strong>{{ report.label }}</strong>
            <UIBadge :tone="selected === report.value ? 'accent' : 'neutral'">
              {{ selected === report.value ? '이벤트 받는 중' : '받지 않음' }}
            </UIBadge>
          </div>
          <span>상태: {{ statuses[state.status] }}</span>
          <div class="action-events__buttons">
            <UIButton size="sm" variant="outline" :loading="state.status === 'pending'" @click="run(report.label)">준비</UIButton>
            <UIButton size="sm" variant="ghost" :disabled="state.status !== 'pending'" @click="cancel()">취소</UIButton>
          </div>
        </div>
      </UIAsyncAction>
    </div>
  </div>
</template>

<style scoped>
.action-events { inline-size: min(100%, 32rem); }

.action-events__reports {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 14rem), 1fr));
  gap: var(--opus-space-sm);
}

.action-events__report {
  display: grid;
  gap: var(--opus-space-xs);
  padding: var(--opus-space-sm);
  border: 1px solid var(--opus-color-border);
  border-radius: var(--opus-radius-md);
}

.action-events__report[data-selected] { border-color: var(--opus-color-accent); }

.action-events__title,
.action-events__buttons {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--opus-space-xs);
}

.action-events__title { justify-content: space-between; }
</style>
