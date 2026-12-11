<script setup lang="ts" generic="ID extends string, Receipt">
import type { FileUploadItem, FileUploadItemSnapshot } from '@sectile/vue/form/file-upload'
import { computed, onBeforeUnmount, watch, type Ref } from 'vue'
import UIButton from '../button/UIButton.vue'
import { inputStateAttrs } from '../shared/control.attributes'
import UIProgress from '../progress/UIProgress.vue'
import UIFileRow from './UIFileRow.vue'
import { useActionBinding } from '../headless/action-binding'
import type { ControlSize } from '../shared/control.style'
import { useMessages } from '../shared/opus.messages'
import { createUploadStatusObserver, type FileUploadQueueItemStatusChange } from './file-upload.events'
import { fileMessages } from './file.messages'

const props = defineProps<{
  item: FileUploadItem<ID, File>
  observe: (id: () => ID) => Readonly<Ref<FileUploadItemSnapshot<File, Receipt> | undefined>>
  disabled: boolean
  readonly: boolean
  canStart: boolean
  size?: ControlSize | undefined
  onStatusChange: (...changes: FileUploadQueueItemStatusChange<ID, Receipt>[]) => void
}>()
const emit = defineEmits<{ start: []; cancel: [] }>()

const snapshot = props.observe(() => props.item.id)
const editable = computed(() => !props.disabled && !props.readonly)
const state = computed(() => snapshot.value?.state)
const observeStatus = createUploadStatusObserver<Receipt>()
function reportStatus(current: typeof state.value) {
  const transitions = observeStatus(current)
  if (!transitions.length) return
  const id = props.item.id
  // The native queue rejects commands during its own change notifications.
  queueMicrotask(() => {
    props.onStatusChange(...transitions.map(transition => Object.assign({}, transition, { detail: { ...transition.detail, id } })))
  })
}
watch(state, reportStatus, { immediate: true, flush: 'sync' })
onBeforeUnmount(() => reportStatus(undefined))

const status = computed(() => state.value?.status ?? 'queued')
const progress = computed(() => state.value?.total ? 100 * state.value.loaded / state.value.total : null)
const messages = useMessages('file', fileMessages)
const statusMessages = {
  queued: 'statusQueued', uploading: 'statusUploading', succeeded: 'statusSucceeded', failed: 'statusFailed', canceled: 'statusCanceled',
} as const
const start = useActionBinding({
  pending: () => status.value === 'uploading',
  canInvoke: () => props.canStart && status.value !== 'uploading',
  invoke: () => emit('start'),
})
const cancel = useActionBinding({
  pending: false,
  canInvoke: () => editable.value && status.value === 'uploading',
  invoke: () => emit('cancel'),
})
</script>

<template>
  <li>
    <UIFileRow :file="state?.file ?? item.file" :size="size" v-bind="inputStateAttrs(disabled, readonly)">
      <template #metadata><small :data-status="status">{{ messages[statusMessages[status]] }}</small></template>
      <template v-if="editable && status === 'uploading'" #actions>
        <UIButton size="sm" variant="ghost" :label="messages.cancelFileUpload(props.item.file.name)" :action="cancel">{{ messages.cancel }}</UIButton>
      </template>
      <template v-else-if="editable && (status === 'failed' || status === 'canceled')" #actions>
        <UIButton size="sm" variant="ghost" :label="messages.retryFile(props.item.file.name)" :action="start">{{ messages.retry }}</UIButton>
      </template>
      <UIProgress v-if="status === 'uploading'" class="opus-file-upload-queue__progress" :value="progress" :label="messages.fileUploadProgress(props.item.file.name)" />
    </UIFileRow>
  </li>
</template>

<style scoped>
.opus-file-upload-queue__progress {
  --opus-progress-height: 2px;
  position: absolute;
  inset-inline: var(--opus-space-sm);
  inset-block-end: 2px;
  pointer-events: none;
}
</style>
