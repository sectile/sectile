<script setup lang="ts">
import { Check, Download } from '@lucide/vue'

// `createExport` is the app's request; it stops when its signal aborts.
const { createExport } = defineProps<{ createExport: (input: void, options: { signal: AbortSignal }) => Promise<string> }>()
const status = defineModel<string>('status', { default: 'idle' })
</script>

<template>
  <UIAsyncAction :work="createExport" @status-change="change => status = change.current" v-slot="{ run, cancel, state }">
    <div class="export-actions">
      <UIButton :icon="state.status === 'succeeded' ? Check : Download" :loading="state.status === 'pending'" @click="run(undefined)">
        {{ state.status === 'failed' ? "다시 시도" : "내보내기 준비" }}
      </UIButton>
      <UIButton :disabled="state.status !== 'pending'" variant="outline" @click="cancel()">준비 취소</UIButton>
    </div>
    <pre v-if="state.status === 'succeeded'" aria-label="검토 기록 CSV">{{ state.result }}</pre>
  </UIAsyncAction>
</template>

<style scoped>
.export-actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--opus-space-sm);
}
</style>
