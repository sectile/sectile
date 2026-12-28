<script setup lang="ts">
import type { AsyncActionStatusChange, AsyncWork } from '@sectile/opus'
import { ref } from 'vue'

/** Prepares a report and resolves with its file name. */
const { prepare } = defineProps<{ prepare: AsyncWork<string, string> }>()
/** The file name of the selected report's last successful preparation. */
const fileName = defineModel<string>('fileName')
/** The selected report's last status, or undefined until it changes. */
const status = defineModel<'pending' | 'succeeded' | 'failed' | 'canceled'>('status')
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

function observe(target: string, change: AsyncActionStatusChange<string>) {
  if (target !== selected.value) return
  status.value = change.current === 'idle' ? 'canceled' : change.current
  fileName.value = change.current === 'succeeded' ? change.detail.result : undefined
  const transition = `${change.previous} → ${change.current} (${change.reason})`
  if (change.current === 'succeeded') emit('trace', change.reason, `${transition} / ${change.detail.result}`)
  else if (change.current === 'failed') emit('trace', change.reason, `${transition} / 보고서를 준비하지 못함`)
  else emit('trace', change.reason, transition)
}

function selectTarget(value: string | null) {
  if (value === null || value === selected.value) return
  status.value = undefined
  fileName.value = undefined
  selected.value = value
  emit('trace-reset')
  emit('trace', 'target', `${value} / 이벤트 기록과 결과 표시를 비움`)
}
</script>

<template>
  <div class="action-events">
    <UIRadioGroup :model-value="selected" :options="reports" label="이벤트를 받을 보고서" orientation="horizontal" @update:model-value="selectTarget" />
    <div class="action-events__reports">
      <UIAsyncAction v-for="report in reports" :key="report.value" :work="prepare"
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
.action-events {
  display: grid;
  gap: var(--opus-space-sm);
  inline-size: min(100%, 32rem);
}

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

.action-events__report[data-selected] { border-color: var(--opus-color-accent-line); }

.action-events__title,
.action-events__buttons {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--opus-space-xs);
}

.action-events__title { justify-content: space-between; }
</style>
