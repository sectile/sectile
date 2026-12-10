<script lang="ts">
import type { FileInputDragCause } from '@sectile/opus'

type EventName = 'dragChange' | 'update:modelValue' | 'change' | 'reject'
export type TraceEntry = { sequence: number; name: EventName; detail: string }
export type DragChange = { dragging: boolean; cause: FileInputDragCause }

type FileInputInstance = InstanceType<typeof import('#components').UIFileInput>
</script>

<script setup lang="ts">
import { defineComponentHandlers } from '@sectile/opus'

const input = defineModel<FileInputInstance | null>('input', { default: null })
const dragChange = defineModel<DragChange>('dragChange')

const disabled = defineModel<boolean>('disabled', { default: false })

const trace = defineModel<TraceEntry[]>('trace', { default: () => [] })

function record(name: EventName, detail: string) {
  trace.value.push({ sequence: trace.value.length + 1, name, detail })
}

function describeFiles(files: readonly File[]) {
  return files.map(file => `${file.name} (${file.size} B)`).join(', ') || '선택한 파일 없음'
}

const handlers = defineComponentHandlers('UIFileInput', {
  'dragChange': (dragging, cause) => {
    dragChange.value = { dragging, cause }
    record('dragChange', `${dragging} (${cause})`)
  },
  'update:modelValue': files => record('update:modelValue', describeFiles(files)),
  'change': (files, source) => record('change', `${describeFiles(files)} / ${source}`),
  'reject': error => record('reject', error.code),
})
</script>

<template>
  <UIFileInput v-bind="handlers" ref="input" class="file-input-events__input" :disabled label="검토 파일" variant="card" accept="text/plain" :max-file-size="64" />
</template>

<style scoped>
.file-input-events__input { inline-size: min(100%, 32rem); }
</style>
