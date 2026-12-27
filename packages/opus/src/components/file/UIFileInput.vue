<script setup lang="ts">
import {
  FileInputClear,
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
import { attributeVariants, defineRecipe } from '../shared/recipe-variants'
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
  variant?: 'compact' | 'card'
  preview?: boolean
  size?: ControlSize
  accept?: string
  multiple?: boolean | undefined
  maxFiles?: number
  maxFileSize?: number
  maxTotalSize?: number
  maxAcceptCodeUnits?: number
  maxMetadataCodeUnits?: number
}>(), { disabled: undefined, readonly: undefined, required: undefined, multiple: undefined, variant: 'compact', size: 'md', clearable: true })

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
    options: { class: 'opus-file-input__options' },
    action: {},
  },
  variants: {
    layout: attributeVariants('options', ['data-layout'], ['compact', 'card']),
    action: { replace: { action: { class: 'opus-file-input__replace' } } },
  },
  defaults: { layout: 'compact' },
})
const styles = computed(() => fileInputRecipe({ layout: props.variant }))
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

const trigger = useTemplateRef<InstanceType<typeof FileInputTrigger>>('trigger')

function focusTrigger() {
  const button = trigger.value?.element
  if (button instanceof HTMLElement) button.focus()
}

function hideLeavingSection(element: Element) {
  element.setAttribute('inert', '')
}

function hasInlineFile() {
  return props.variant === 'compact' && !props.multiple && !slots.picker
}

function hasSeparateSummary(state: FileInputSlotProps) {
  return props.variant === 'compact' || state.readonly || !!slots.picker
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
      :data-inline-file="hasInlineFile() || undefined"
    >
      <FileInputInput class="opus-file-input__native" tabindex="-1" :aria-label="label" />
      <template v-if="hasInlineFile()">
        <UIFileRow
          :file="state.files[0]"
          :placeholder="state.readonly ? messages.noFileSelected : pickerLabel ?? messages.chooseFile"
          :size="size"
          :preview="preview"
          v-bind="inputStateAttrs(state.disabled, state.readonly)"
          :aria-invalid="state.error ? 'true' : undefined"
        >
          <template v-if="!state.files.length" #icon><AttachIcon /></template>
          <template v-if="$slots['file-name'] && state.files[0]" #name>
            <slot name="file-name" :file="state.files[0]" />
          </template>
          <template v-if="!state.readonly || state.disabled" #picker>
            <FileInputTrigger
              ref="trigger"
              as-child
              :aria-label="state.files[0] ? messages.replaceFile(state.files[0].name) : pickerLabel ?? messages.chooseFile"
              :title="state.files[0]?.name"
              :aria-describedby="[hint && `${id}-hint`, state.error && `${id}-error`].filter(Boolean).join(' ') || undefined"
            >
              <UIButton size="sm" variant="ghost" v-bind="fileInputRecipe({ action: state.files[0] ? 'replace' : undefined }).action">
                <template v-if="!state.files[0]" #leading><NextIcon /></template>
              </UIButton>
            </FileInputTrigger>
          </template>
          <template v-if="clearable && state.files[0] && !state.disabled && !state.readonly" #actions>
            <UIClearButton :label="clearLabel ?? messages.removeFile(state.files[0].name)" @click="remove(0)" />
          </template>
        </UIFileRow>
        <small v-if="hint" :id="`${id}-hint`" class="opus-file-input__hint">{{ hint }}</small>
      </template>
      <template v-else>
        <FileInputTrigger
          v-if="$slots['picker'] && (!state.readonly || state.disabled)"
          ref="trigger"
          as-child
          v-bind="definedProps({
            'aria-label': pickerLabel,
            'aria-describedby': [hint && `${id}-hint`, state.error && `${id}-error`].filter(Boolean).join(' ') || undefined,
            'aria-invalid': state.error ? 'true' : undefined,
          })"
        >
          <slot name="picker" v-bind="state" />
        </FileInputTrigger>
        <div v-else-if="variant === 'card' && (!state.readonly || state.disabled)"
          class="opus-file-input__card" v-bind="controlRecipe({ size }).root">
          <FileInputTrigger
            ref="trigger"
            v-bind="{ ...styles.picker, ...controlRecipe({ size }).root }"
            :data-dragging="state.dragging || undefined"
            :data-has-files="state.files.length > 0 || undefined"
            :data-opus-readonly="state.readonly || undefined"
            :aria-labelledby="`${id}-picker-label`"
            :aria-describedby="[`${id}-instructions`, hint && `${id}-hint`, state.error && `${id}-error`].filter(Boolean).join(' ')"
            :aria-invalid="state.error ? 'true' : undefined"
          />
          <div class="opus-file-input__card-copy">
            <DropIcon v-if="state.dragging" class="opus-file-input__mark" aria-hidden="true" />
            <SuccessIcon v-else-if="state.files.length && !state.error" class="opus-file-input__mark" aria-hidden="true" />
            <AttachIcon v-else class="opus-file-input__mark" aria-hidden="true" />
            <strong :id="`${id}-picker-label`">{{ state.dragging ? messages.dropFiles : pickerLabel ?? (state.files.length ? messages.chooseAgain : messages.chooseFile) }}</strong>
            <span :id="`${id}-instructions`" class="opus-file-input__hint">
              {{ state.disabled ? messages.pickerDisabled : state.files.length ? messages.selectedCount(state.files.length) : messages.dropOrPaste }}
            </span>
            <small v-if="hint" :id="`${id}-hint`" class="opus-file-input__hint">{{ hint }}</small>
          </div>
        </div>
        <div
          v-if="hasSeparateSummary(state) || clearable && state.files.length > 1 && !state.disabled"
          v-bind="styles.options"
        >
          <div class="opus-file-input__controls">
            <template v-if="hasSeparateSummary(state)">
              <FileInputTrigger
                v-if="!$slots['picker'] && (!state.readonly || state.disabled)"
                ref="trigger"
                as-child
                :aria-describedby="[hint && `${id}-hint`, state.error && `${id}-error`].filter(Boolean).join(' ') || undefined"
                :aria-invalid="state.error ? 'true' : undefined"
              >
                <UIButton :size="size" variant="outline">
                  <template #leading><AttachIcon /></template>
                  {{ pickerLabel ?? (state.files.length ? messages.chooseAgain : messages.chooseFile) }}
                </UIButton>
              </FileInputTrigger>
              <span class="opus-file-input__status" role="status">
                <SuccessIcon v-if="state.files.length && !state.error" aria-hidden="true" />
                {{ state.files.length ? messages.selectedCount(state.files.length) : messages.noFileSelected }}
              </span>
            </template>
            <FileInputClear v-if="clearable && state.files.length > 1 && !state.readonly && !state.disabled" as-child>
              <UIClearButton :label="clearLabel ?? messages.clearAll" @click="focusTrigger" />
            </FileInputClear>
          </div>
          <small v-if="hasSeparateSummary(state) && hint" :id="`${id}-hint`" class="opus-file-input__hint">{{ hint }}</small>
        </div>
      </template>
      <span v-if="variant === 'compact' && !$slots['picker'] && state.dragging" class="opus-file-input__drop-feedback" aria-hidden="true">
        <DropIcon />
        {{ messages.dropFiles }}
      </span>
      <div class="opus-file-input__section" :data-open="!!state.error || undefined">
        <Transition name="opus-file-section" @before-leave="hideLeavingSection">
          <p v-if="state.error" :id="`${id}-error`" class="opus-file-input__error" role="alert">
            <ErrorIcon aria-hidden="true" />
            <span>{{ errorText(state.error.code) }}</span>
          </p>
        </Transition>
      </div>
      <div v-if="!hasInlineFile()" class="opus-file-input__section" :data-open="state.files.length > 0 || undefined">
        <Transition name="opus-file-section" @before-leave="hideLeavingSection">
          <OrderedTransitionGroup v-if="state.files.length" tag="ul" name="opus-file" class="opus-file-input__files" :aria-label="messages.selectedFiles">
            <li v-for="({ file, key }, index) in fileRows(state.files)" :key="key">
              <UIFileRow :file="file" :size="size" :preview="preview" v-bind="inputStateAttrs(state.disabled, state.readonly)">
                <template v-if="$slots['file-name']" #name><slot name="file-name" :file="file" /></template>
                <template v-if="clearable && !state.disabled && !state.readonly" #actions>
                  <UIClearButton :label="(state.files.length === 1 ? clearLabel : undefined) ?? messages.removeFile(file.name)" @click="remove(index)" />
                </template>
              </UIFileRow>
            </li>
          </OrderedTransitionGroup>
        </Transition>
      </div>
    </FileInputDropzone>
  </FileInputRoot>
</template>
