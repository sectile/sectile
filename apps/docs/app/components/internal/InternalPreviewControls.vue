<script lang="ts">
const delays = [
  { value: '0', label: '지연 없음' },
  { value: '600', label: '0.6초' },
  { value: '2000', label: '2초' },
  { value: '6000', label: '6초' },
]

const failures = [
  { value: 'off', label: '정상 응답' },
  { value: 'next', label: '다음 요청 한 번 실패' },
  { value: 'every', label: '3번째마다 실패' },
  { value: 'always', label: '계속 실패' },
]

const kinds = [
  { value: 'retryable', label: '다시 시도하면 될 수 있음' },
  { value: 'permanent', label: '다시 시도해도 실패' },
]
</script>

<script setup lang="ts">
import { computed } from 'vue'
import type { InternalPreviewControlled, InternalPreviewFailure, InternalPreviewFailureKind } from '~/utils/internal-preview-harness'

/**
 * The controls a reader uses to slow down, fail or empty the answers of an example's preview harness.
 * Put it in the `#header` slot of `InternalExample`.
 */
const { harness, empty = true } = defineProps<{
  harness: InternalPreviewControlled
  /** Show the empty answer switch; a windowed source that rejects an empty block past its start turns it off. */
  empty?: boolean
}>()

const delay = computed({
  get: () => String(harness.settings.delayMs),
  set: value => { harness.settings.delayMs = Number(value ?? 0) },
})
const failure = computed({
  get: () => harness.settings.failure,
  set: value => { harness.settings.failure = (value ?? 'off') as InternalPreviewFailure },
})
const kind = computed({
  get: () => harness.settings.failureKind,
  set: value => { harness.settings.failureKind = (value ?? 'retryable') as InternalPreviewFailureKind },
})
</script>

<template>
  <div class="internal-preview-controls" role="group" aria-label="응답 시뮬레이션">
    <InternalExampleControl v-slot="{ labelID }" label="응답 시간">
      <UISelect v-model="delay" :options="delays" size="sm" :aria-labelledby="labelID" />
    </InternalExampleControl>
    <InternalExampleControl v-slot="{ labelID }" label="실패">
      <UISelect v-model="failure" :options="failures" size="sm" :aria-labelledby="labelID" />
    </InternalExampleControl>
    <InternalExampleControl v-slot="{ labelID }" label="오류 종류">
      <UISelect v-model="kind" :options="kinds" size="sm" :disabled="failure === 'off'" :aria-labelledby="labelID" />
    </InternalExampleControl>
    <UISwitch v-if="empty" v-model="harness.settings.empty" label="빈 응답" size="sm" variant="outline" />
    <UIButton size="sm" variant="outline" @click="harness.reset()">설정 초기화</UIButton>
    <output class="internal-preview-controls__counts" aria-live="off">
      요청 {{ harness.counts.started }}회, 대기 {{ harness.counts.active }}회, 성공 {{ harness.counts.succeeded }}회,
      실패 {{ harness.counts.failed }}회, 취소 {{ harness.counts.aborted }}회
    </output>
  </div>
</template>

<style scoped>
.internal-preview-controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--opus-space-xs) var(--opus-space-md);
  min-inline-size: 0;
}

.internal-preview-controls__counts {
  color: var(--opus-color-text-muted);
  font-size: var(--opus-font-size-metadata);
  font-variant-numeric: tabular-nums;
}
</style>
