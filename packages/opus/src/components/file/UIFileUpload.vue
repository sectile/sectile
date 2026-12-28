<script setup lang="ts" generic="Receipt = unknown">
import { FileInputInput } from '@sectile/vue/form/file-input'
import type { FileUploadAdapter, UseFileUploadReturn } from '@sectile/vue/form/file-upload'
import { computed, shallowRef, useTemplateRef, watch, type ShallowUnwrapRef } from 'vue'
import UIButton from '../button/UIButton.vue'
import { useInputState } from '../shared/control.attributes'
import type { ControlSize } from '../shared/control.style'
import { CancelIcon, NextIcon, RetryIcon, UploadIcon } from '../shared/icons'
import { useMessages } from '../shared/opus.messages'
import UIOverflowText from '../overflow-text/UIOverflowText.vue'
import UIProgress from '../progress/UIProgress.vue'
import UIFileInput from './UIFileInput.vue'
import UIFileRow from './UIFileRow.vue'
import FileUploadAttempt from './FileUploadAttempt.vue'
import { createUploadStatusObserver, type FileUploadFileChange, type FileUploadStatusChange } from './file-upload.events'
import { useFileUploadField } from './file-upload.composition'
import { fileMessages } from './file.messages'

defineOptions({ inheritAttrs: false, __sectileFormLabelMode: 'labelledby' })

const props = withDefaults(defineProps<{
  file?: File | null
  adapter: FileUploadAdapter<File, Receipt>
  autoStart?: boolean
  size?: ControlSize
  disabled?: boolean | undefined
  readonly?: boolean | undefined
}>(), { disabled: undefined, readonly: undefined })

const emit = defineEmits<{
  fileChange: [change: FileUploadFileChange]
  statusChange: [change: FileUploadStatusChange<Receipt>]
}>()

const { disabled, readonly, editable, attrs: stateAttrs } = useInputState(props)
const messages = useMessages('file', fileMessages)
const row = useTemplateRef<InstanceType<typeof UIFileRow>>('row')
const field = useFileUploadField(() => row.value?.$el ?? null)

const files = shallowRef<readonly File[]>([])
const fileInput = useTemplateRef<InstanceType<typeof UIFileInput>>('fileInput')
const file = computed(() => props.file === undefined ? files.value[0] ?? null : props.file)
const attemptKey = computed(() => file.value ? Symbol() : undefined)

type Attempt = Pick<UseFileUploadReturn<File, Receipt>, 'snapshot' | 'error' | 'ready' | 'start' | 'cancel'> & { file: File }
const attempt = useTemplateRef<ShallowUnwrapRef<Attempt>>('attempt')
const state = computed(() => {
  const current = attempt.value?.snapshot?.state
  return current?.file === file.value ? current : undefined
})
watch(file, (current, previous) => {
  emit('fileChange', { previous, current, reason: props.file === undefined ? 'picker' : 'prop' })
}, { flush: 'sync' })

const observeStatus = createUploadStatusObserver<Receipt>()
watch([file, state, () => attempt.value?.file === file.value ? attempt.value?.error : undefined], ([selected, current, error]) => {
  for (const change of observeStatus(current, selected && error ? { file: selected, cause: error } : undefined)) {
    emit('statusChange', change)
  }
}, { immediate: true, flush: 'sync' })
const progress = computed(() => state.value?.total
  ? 100 * state.value.loaded / state.value.total
  : null)
type UploadStatus = { status?: 'queued' | 'canceled' | 'uploading' | 'succeeded' | 'failed' | undefined }

defineSlots<{
  name?(): unknown
  picker?(state: { file: File | null; disabled: boolean; readonly: boolean }): unknown
  status?(state: UploadStatus): unknown
  upload?(state: UploadStatus): unknown
  cancel?(): unknown
}>()
</script>

<template>
  <UIFileRow ref="row" class="opus-file-upload" role="group" :aria-label="messages.fileUpload" :aria-disabled="disabled || undefined"
    :aria-description="readonly ? messages.readOnly : undefined" :tabindex="readonly ? 0 : undefined"
    v-bind="{ ...$attrs, ...field, ...stateAttrs }" :file="file" :size="size" preview
    :placeholder="readonly || (props.file !== undefined && !$slots['picker']) ? messages.noFileSelected : messages.chooseFile">
    <UIFileInput v-if="props.file === undefined && !$slots['picker']" ref="fileInput" v-model="files" :disabled="disabled" :readonly="readonly">
      <FileInputInput hidden tabindex="-1" />
    </UIFileInput>
    <FileUploadAttempt v-if="file" :key="attemptKey!" ref="attempt" :file="file" :adapter="adapter" :auto-start="autoStart && editable" />
    <template v-if="!file" #icon><UploadIcon /></template>
    <template v-if="$slots['name']" #name>
      <slot name="name">{{ file?.name ?? (readonly || (props.file !== undefined && !$slots['picker']) ? messages.noFileSelected : messages.chooseFile) }}</slot>
    </template>
    <template v-if="!readonly && ($slots['picker'] || props.file === undefined)" #picker>
      <span v-if="$slots['picker']" :inert="disabled">
        <slot name="picker" :file="file" :disabled="disabled" :readonly="readonly" />
      </span>
      <UIButton v-else
          size="sm"
          variant="ghost"
          :label="file ? messages.replaceFile(file.name) : messages.chooseFile"
          :title="file?.name"
          :disabled="disabled"
          @click="editable && fileInput?.open()"
        >
          <template #leading><NextIcon /></template>
      </UIButton>
    </template>
    <template #metadata>
      <small class="opus-file-upload__status">
        <UIOverflowText trigger="parent">
          <slot name="status" :status="state?.status">
            <span v-if="(file && attempt?.error) || state?.status === 'failed'" role="alert">{{ messages.uploadFailed }}</span>
          </slot>
        </UIOverflowText>
      </small>
    </template>
    <UIProgress v-if="state?.status === 'uploading'" class="opus-file-upload__progress" :value="progress" :label="messages.uploadProgress" />
    <template v-if="!readonly && file && state?.status !== 'succeeded'" #actions>
      <UIButton
        v-if="state?.status === 'uploading'"
        size="sm"
        :variant="$slots['picker'] ? 'ghost' : 'outline'"
        :label="$slots['picker'] && !$slots['cancel'] ? messages.cancelUpload : undefined"
        :disabled="disabled"
        @click="editable && attempt?.cancel()"
      >
        <template v-if="$slots['picker'] && !$slots['cancel']" #leading><CancelIcon /></template>
        <slot v-if="!$slots['picker'] || $slots['cancel']" name="cancel">{{ messages.cancel }}</slot>
      </UIButton>
      <UIButton
        v-else-if="state?.status === 'failed' || state?.status === 'canceled' || (!autoStart && !$slots['picker'])"
        size="sm"
        :variant="$slots['picker'] ? 'ghost' : 'solid'"
        :label="$slots['picker'] && !$slots['upload'] ? messages.retry : undefined"
        :disabled="disabled || !attempt?.ready"
        @click="editable && attempt?.start()"
      >
        <template v-if="$slots['picker'] && !$slots['upload']" #leading><RetryIcon /></template>
        <slot v-if="!$slots['picker'] || $slots['upload']" name="upload" :status="state?.status">{{ state?.status === 'failed' ? messages.retry : messages.upload }}</slot>
      </UIButton>
    </template>
  </UIFileRow>
</template>

<style scoped>
.opus-file-upload {
  grid-template-rows: minmax(0, 1fr) 0;
  inline-size: min(100%, 22rem);
  max-inline-size: 100%;

  /* The row has columns of its own, so an empty line below them asks for the preferred width and shrinks to nothing. */
  &::after {
    display: grid;
    grid-area: 2 / 1 / auto / -1;
    grid-template-columns: minmax(0, calc(22rem - 2 * var(--opus-inset-distance)));
    content: "";
  }
}

.opus-file-upload > :deep(.opus-file-row__details) {
  contain: inline-size;
}

.opus-file-upload__progress {
  --opus-progress-height: 2px;
  position: absolute;
  inset-inline: var(--opus-space-sm);
  inset-block-end: 2px;
  pointer-events: none;
}

.opus-file-upload__status:has(.opus-overflow-text__track:empty) {
  display: none;
}

.opus-file-upload__status {
  min-inline-size: 0;
}

.opus-file-upload__status :deep([role="alert"]) {
  color: var(--opus-color-danger-ink);
}
</style>
