<script setup lang="ts" generic="ID extends string = string, Receipt = unknown">
import { useFileUploadGroup, type FileUploadAdapter, type FileUploadItem } from '@sectile/vue/form/file-upload'
import { computed, toRef, useTemplateRef } from 'vue'
import UIButton from '../button/UIButton.vue'
import { useInputState } from '../shared/control.attributes'
import type { ControlSize } from '../shared/control.style'
import { useMessages } from '../shared/opus.messages'
import FileUploadQueueRow from './FileUploadQueueRow.vue'
import { useActionBinding } from '../headless/action-binding'
import type { FileUploadQueueItemStatusChange } from './file-upload.events'
import { useFileUploadField } from './file-upload.composition'
import { fileMessages } from './file.messages'

defineOptions({ __sectileFormLabelMode: 'labelledby' })

const props = withDefaults(defineProps<{
  items: readonly FileUploadItem<ID, File>[]
  adapter: FileUploadAdapter<File, Receipt>
  concurrency?: number
  size?: ControlSize
  label?: string
  disabled?: boolean | undefined
  readonly?: boolean | undefined
}>(), { disabled: undefined, readonly: undefined })

const emit = defineEmits<{ itemStatusChange: [change: FileUploadQueueItemStatusChange<ID, Receipt>] }>()

const { disabled, readonly, editable, attrs: stateAttrs } = useInputState(props)
const messages = useMessages('file', fileMessages)
const root = useTemplateRef<HTMLDivElement>('root')
const field = useFileUploadField(() => root.value)
const queue =useFileUploadGroup({ items: toRef(props, 'items'), adapter: toRef(props, 'adapter'), concurrency: () => props.concurrency ?? 3 })
const { snapshot, ready, error, useItem } = queue
const busy = computed(() => Boolean(snapshot.value?.state.active || snapshot.value?.state.pending))
const canStart = computed(() => editable.value && ready.value && !error.value)
const completed = computed(() => snapshot.value?.state.counts.succeeded ?? 0)
const allComplete = computed(() => props.items.length > 0 && completed.value === props.items.length)

function start(ids?: readonly ID[]) {
  return canStart.value ? queue.start(ids) : undefined
}

function cancel(ids?: readonly ID[]) {
  return editable.value && ready.value ? queue.cancel(ids) : undefined
}

function reset() {
  return canStart.value && !busy.value ? queue.reset() : undefined
}

const startAction = useActionBinding({
  pending: busy,
  canInvoke: () => canStart.value && !busy.value && props.items.length > 0,
  invoke: () => { start() },
})
const cancelAction = useActionBinding({
  pending: false,
  canInvoke: () => editable.value && ready.value && busy.value,
  invoke: () => { cancel() },
})

function itemStatusChange(...changes: FileUploadQueueItemStatusChange<ID, Receipt>[]) {
  for (const change of changes) emit('itemStatusChange', change)
}

defineExpose<{
  start: typeof start
  cancel: typeof cancel
  reset: typeof reset
  snapshot: typeof snapshot
  getItem: typeof queue.getItem
}>({ start, cancel, reset, snapshot, getItem: queue.getItem })
</script>

<template>
  <div ref="root" class="opus-file-upload-queue" v-bind="{ ...field, ...stateAttrs }" role="group" :aria-label="label ?? messages.queue"
    :aria-disabled="disabled || undefined" :aria-description="readonly ? messages.readOnly : undefined" :tabindex="readonly ? 0 : undefined">
    <ul class="opus-file-upload-queue__items">
      <FileUploadQueueRow v-for="item in items" :key="item.id" :item="item" :observe="useItem"
        :size="size"
        :disabled="disabled" :readonly="readonly" :can-start="canStart"
        :on-status-change="itemStatusChange"
        @start="start([item.id])" @cancel="cancel([item.id])" />
    </ul>
    <div class="opus-file-upload-queue__footer">
      <output aria-live="polite">{{ messages.queueCompleted(completed, items.length) }}</output>
      <span v-if="error" role="alert">{{ messages.queueError }}</span>
      <template v-if="!readonly || disabled">
        <UIButton v-if="busy" :size="size" variant="outline" :disabled="disabled || !ready" :action="cancelAction">{{ messages.queueCancel }}</UIButton>
        <UIButton v-else-if="allComplete" :size="size" variant="outline" :disabled="!canStart" @click="reset()">{{ messages.queueReset }}</UIButton>
        <UIButton v-else :size="size" :disabled="!canStart || !items.length" :action="startAction">{{ messages.queueStart }}</UIButton>
      </template>
    </div>
  </div>
</template>

<style scoped>
.opus-file-upload-queue,
.opus-file-upload-queue__items {
  display: grid;
  gap: var(--opus-space-sm);
  min-inline-size: 0;
}

.opus-file-upload-queue {
  inline-size: min(100%, 24rem);
  font-family: var(--opus-font-sans);
}

.opus-file-upload-queue__items {
  gap: var(--opus-space-xs);
  margin: 0;
  padding: 0;
  list-style: none;
}

.opus-file-upload-queue__footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--opus-space-sm);
  color: var(--opus-color-text-muted);
  font-size: var(--opus-font-size-metadata);
}
</style>
