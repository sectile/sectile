<script setup lang="ts">
import {
  FileInputDropzone,
  FileInputInput,
  FileInputRoot,
  FileInputTrigger,
  type FileInputErrorCode,
  type FileInputRootProps,
  type FileInputSlotProps,
} from '@sectile/vue/form/file-input'
import { computed, useId, useTemplateRef } from 'vue'
import UIButton from '../button/UIButton.vue'
import UIClearButton from '../clear/UIClearButton.vue'
import type { ClearableProps } from '../clear/clearable'
import { provideRequiredMessage } from '../form/required-message'
import { definedProps, groupAttrs, inputStateAttrs } from '../shared/control.attributes'
import { controlRecipe, type ControlSize } from '../shared/control.style'
import { AttachIcon, DropIcon, ErrorIcon, NextIcon, SuccessIcon } from '../shared/icons'
import { useMessages } from '../shared/opus.messages'
import { OrderedTransitionGroup } from '../shared/ordered-transition-group'
import { defineRecipe } from '../shared/recipe-variants'
import type { FileInputEvents, FileInputExpose } from './file-input.contracts'
import { fileMessages, type FileMessages } from './file.messages'
import UIFileRow from './UIFileRow.vue'

defineOptions({ inheritAttrs: false })
const props = withDefaults(defineProps<Omit<FileInputRootProps, 'policy' | 'disabled' | 'readonly' | 'required'> & ClearableProps & {
  disabled?: boolean | undefined
  readonly?: boolean | undefined
  required?: boolean | undefined
  label?: string
  hint?: string
  pickerLabel?: string
  /** `field` is one line with the height of the other controls, `card` an area to drop files on. */
  variant?: 'field' | 'card'
  preview?: boolean
  size?: ControlSize
  accept?: string
  multiple?: boolean | undefined
  maxFiles?: number
  maxFileSize?: number
  maxTotalSize?: number
  maxAcceptCodeUnits?: number
  maxMetadataCodeUnits?: number
}>(), { disabled: undefined, readonly: undefined, required: undefined, multiple: undefined, variant: 'field', size: 'md', clearable: true })

const emit = defineEmits<FileInputEvents>()

const slots = defineSlots<{
  default?(state: FileInputSlotProps): unknown
  picker?(state: FileInputSlotProps): unknown
  'file-name'?(state: { file: File }): unknown
}>()

const picker = useTemplateRef<InstanceType<typeof FileInputRoot>>('picker')

const policy = computed(() => definedProps({
  accept: props.accept, multiple: props.multiple, maxFiles: props.maxFiles,
  maxFileSize: props.maxFileSize, maxTotalSize: props.maxTotalSize,
  maxAcceptCodeUnits: props.maxAcceptCodeUnits, maxMetadataCodeUnits: props.maxMetadataCodeUnits,
}))
const rootProps = computed(() => {
  const { label, hint, pickerLabel, variant, preview, size, clearable, clearLabel,
    accept, multiple, maxFiles, maxFileSize, maxTotalSize, maxAcceptCodeUnits, maxMetadataCodeUnits, ...nativeProps } = props
  return definedProps(nativeProps)
})
const id = useId()
const fileInputRecipe = defineRecipe({
  slots: {
    root: { class: 'opus-file-input' },
    picker: { class: 'opus-field-control opus-file-input__picker', 'data-layout': 'card' },
    action: {},
  },
  variants: {
    action: { replace: { action: { class: 'opus-file-input__replace' } } },
  },
})
const styles = fileInputRecipe()
const fileKeys = new WeakMap<File, number>()
let nextFileKey = 0

const messages = useMessages('file', fileMessages)
provideRequiredMessage(() => messages.value.fileRequired)
const errorMessages: Partial<Record<FileInputErrorCode, keyof FileMessages & `error${string}`>> = {
  'form-file-count-exceeded': 'errorCountExceeded',
  'form-file-size-exceeded': 'errorSizeExceeded',
  'form-file-total-size-exceeded': 'errorTotalSizeExceeded',
  'form-file-type-rejected': 'errorTypeRejected',
  'dom.file-input-directory-rejected': 'errorDirectoryRejected',
}

function errorText(code: FileInputErrorCode) {
  return messages.value[errorMessages[code] ?? 'errorSelection']
}

function fileRows(files: readonly File[]) {
  // A replacement updates the single selection in place.
  if (!props.multiple && files.length === 1) return [{ file: files[0]!, key: 'single' }]

  const occurrences = new Map<File, number>()
  return files.map((file) => {
    if (!fileKeys.has(file)) fileKeys.set(file, nextFileKey++)
    const occurrence = occurrences.get(file) ?? 0
    occurrences.set(file, occurrence + 1)
    return { file, key: `${fileKeys.get(file)}-${occurrence}` }
  })
}

function remove(index: number) {
  if (picker.value?.removeFile(index)) focusTrigger()
}

function clearAll() {
  if (picker.value?.clear()) focusTrigger()
}

const trigger = useTemplateRef<InstanceType<typeof FileInputTrigger>>('trigger')

function focusTrigger() {
  const button = trigger.value?.element
  if (button instanceof HTMLElement) button.focus()
}

function hideLeavingSection(element: Element) {
  element.setAttribute('inert', '')
}

/** One field in a line picks the files. It holds the one file, or the number of several, which the list below names. */
function hasField() {
  return props.variant === 'field' && !slots.picker
}

function hasPicker(state: FileInputSlotProps) {
  return !state.readonly || state.disabled
}

function isClearable(state: FileInputSlotProps) {
  return props.clearable && state.files.length > 0 && !state.disabled && !state.readonly
}

function pickerText(state: FileInputSlotProps) {
  return props.pickerLabel ?? (state.files.length ? messages.value.chooseAgain : messages.value.chooseFile)
}

function descriptionIDs(state: FileInputSlotProps, status?: string | false) {
  return [status, props.hint && `${id}-hint`, state.error && `${id}-error`].filter(Boolean).join(' ') || undefined
}

defineExpose<FileInputExpose>({
  get element() { return picker.value?.element ?? null },
  get input() { return picker.value?.input ?? null },
  get files() { return picker.value?.files ?? [] },
  open: () => picker.value?.open() ?? false,
  focus: () => picker.value?.focus() ?? false,
  clear: () => picker.value?.clear() ?? false,
  selectFiles: files => picker.value?.selectFiles(files) ?? false,
  removeFile: index => picker.value?.removeFile(index) ?? false,
  refresh: () => picker.value?.refresh() ?? false,
})
</script>

<template>
  <FileInputRoot ref="picker" v-bind="{ ...rootProps, ...groupAttrs($attrs), policy }" v-slot="state"
    @update:model-value="emit('update:modelValue', $event)"
    @change="(files, source) => emit('change', files, source)"
    @drag-change="(dragging, cause) => emit('dragChange', dragging, cause)"
    @reject="emit('reject', $event)">
    <slot v-if="$slots['default']" v-bind="state" />
    <FileInputDropzone
      v-else
      v-bind="{ ...styles.root, ...inputStateAttrs(state.disabled, state.readonly) }"
      :role="state.readonly && !state.disabled ? 'group' : undefined"
      :aria-label="state.readonly ? label ?? messages.selectedFiles : undefined"
      :aria-description="state.readonly ? messages.readOnly : undefined"
      :tabindex="state.readonly && !state.disabled ? 0 : undefined"
      :data-file-field="hasField() || undefined"
    >
      <FileInputInput class="opus-file-input__native" tabindex="-1" :aria-label="label" />
      <template v-if="hasField()">
        <UIFileRow
          :file="multiple ? undefined : state.files[0]"
          :selection="multiple ? { id: `${id}-status`, count: state.files.length } : undefined"
          :placeholder="state.readonly ? messages.noFileSelected : pickerLabel ?? messages.chooseFile"
          :size="size"
          :preview="preview"
          v-bind="inputStateAttrs(state.disabled, state.readonly)"
          :aria-invalid="state.error ? 'true' : undefined"
        >
          <template v-if="multiple || !state.files.length" #icon><AttachIcon /></template>
          <template v-if="!multiple && $slots['file-name'] && state.files[0]" #name>
            <slot name="file-name" :file="state.files[0]" />
          </template>
          <template v-if="hasPicker(state)" #picker>
            <FileInputTrigger
              ref="trigger"
              as-child
              :aria-label="!multiple && state.files[0] ? messages.replaceFile(state.files[0].name) : pickerText(state)"
              :title="multiple ? undefined : state.files[0]?.name"
              :aria-describedby="descriptionIDs(state, multiple && state.files.length > 0 && `${id}-status`)"
            >
              <UIButton size="sm" variant="ghost" v-bind="fileInputRecipe({ action: state.files.length ? 'replace' : undefined }).action">
                <template v-if="!state.files.length" #leading><NextIcon /></template>
              </UIButton>
            </FileInputTrigger>
          </template>
          <template v-if="isClearable(state)" #actions>
            <UIClearButton v-if="multiple" :label="clearLabel ?? messages.clearAll" @click="clearAll" />
            <UIClearButton v-else :label="clearLabel ?? messages.removeFile(state.files[0]!.name)" @click="remove(0)" />
          </template>
          <span v-if="state.dragging" class="opus-file-input__drop-feedback" aria-hidden="true">
            <DropIcon />
            {{ messages.dropFiles }}
          </span>
        </UIFileRow>
        <small v-if="hint" :id="`${id}-hint`" class="opus-file-input__hint">{{ hint }}</small>
      </template>
      <div v-else-if="!$slots['picker'] && hasPicker(state)" class="opus-inset-frame opus-file-input__card" v-bind="controlRecipe({ size }).root">
        <FileInputTrigger
          ref="trigger"
          v-bind="{ ...styles.picker, ...controlRecipe({ size }).root }"
          :data-dragging="state.dragging || undefined"
          :data-has-files="state.files.length > 0 || undefined"
          :data-opus-readonly="state.readonly || undefined"
          :aria-labelledby="`${id}-picker-label`"
          :aria-describedby="descriptionIDs(state, `${id}-instructions`)"
          :aria-invalid="state.error ? 'true' : undefined"
        />
        <div class="opus-file-input__card-copy">
          <DropIcon v-if="state.dragging" class="opus-file-input__mark" aria-hidden="true" />
          <SuccessIcon v-else-if="state.files.length && !state.error" class="opus-file-input__mark" aria-hidden="true" />
          <AttachIcon v-else class="opus-file-input__mark" aria-hidden="true" />
          <strong :id="`${id}-picker-label`">{{ state.dragging ? messages.dropFiles : pickerText(state) }}</strong>
          <span :id="`${id}-instructions`" class="opus-file-input__hint">
            {{ state.disabled ? messages.pickerDisabled : state.files.length ? messages.selectedCount(state.files.length) : messages.dropOrPaste }}
          </span>
          <small v-if="hint" :id="`${id}-hint`" class="opus-file-input__hint">{{ hint }}</small>
        </div>
        <UIClearButton v-if="multiple && isClearable(state)" :label="clearLabel ?? messages.clearAll" @click="clearAll" />
      </div>
      <template v-else>
        <FileInputTrigger
          v-if="hasPicker(state)"
          ref="trigger"
          as-child
          v-bind="definedProps({
            'aria-label': pickerLabel,
            'aria-describedby': descriptionIDs(state),
            'aria-invalid': state.error ? 'true' : undefined,
          })"
        >
          <slot name="picker" v-bind="state" />
        </FileInputTrigger>
        <small v-if="hint" :id="`${id}-hint`" class="opus-file-input__hint">{{ hint }}</small>
        <div class="opus-inset-frame opus-file-input__summary" v-bind="controlRecipe({ size }).root">
          <span class="opus-file-input__status" role="status">
            <SuccessIcon v-if="state.files.length && !state.error" aria-hidden="true" />
            {{ state.files.length ? messages.selectedCount(state.files.length) : messages.noFileSelected }}
          </span>
          <UIClearButton v-if="multiple && isClearable(state)" :label="clearLabel ?? messages.clearAll" @click="clearAll" />
        </div>
      </template>
      <div class="opus-file-input__section" :data-open="!!state.error || undefined">
        <Transition name="opus-file-section" @before-leave="hideLeavingSection">
          <p v-if="state.error" :id="`${id}-error`" class="opus-file-input__error" role="alert">
            <ErrorIcon aria-hidden="true" />
            <span>{{ errorText(state.error.code) }}</span>
          </p>
        </Transition>
      </div>
      <div v-if="multiple || !hasField()" class="opus-file-input__section" :data-open="state.files.length > 0 || undefined">
        <Transition name="opus-file-section" @before-leave="hideLeavingSection">
          <OrderedTransitionGroup v-if="state.files.length" tag="ul" name="opus-file" class="opus-file-input__files" :aria-label="messages.selectedFiles">
            <li v-for="({ file, key }, index) in fileRows(state.files)" :key="key">
              <UIFileRow :file="file" :size="size" :preview="preview" v-bind="inputStateAttrs(state.disabled, state.readonly)">
                <template v-if="$slots['file-name']" #name><slot name="file-name" :file="file" /></template>
                <template v-if="isClearable(state)" #actions>
                  <UIClearButton :label="(multiple ? undefined : clearLabel) ?? messages.removeFile(file.name)" @click="remove(index)" />
                </template>
              </UIFileRow>
            </li>
          </OrderedTransitionGroup>
        </Transition>
      </div>
    </FileInputDropzone>
  </FileInputRoot>
</template>
