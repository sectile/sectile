<script setup lang="ts">
import { ArrowDownToLine, ChevronRight, CircleAlert, CircleCheck, Paperclip } from '@lucide/vue'
import {
  FileInputClear,
  FileInputDropzone,
  FileInputInput,
  FileInputRoot,
  FileInputTrigger,
  type FileInputErrorCode,
  type FileInputChangeSource,
  type FileInputRootProps,
  type FileInputSlotProps,
} from '@sectile/vue/form/file-input'
import { computed, ref, useId, useTemplateRef } from 'vue'
import { createComponentEvents, omitComponentListeners } from '../../component.events'
import { createTransitionReporter, type TransitionHandler } from '../../component-transitions'
import UIButton from '../button/UIButton.vue'
import UIClearButton from '../clear/UIClearButton.vue'
import type { ClearableProps } from '../clear/clearable'
import { definedControlAttrs, inputStateAttrs } from '../shared/control.attributes'
import { controlRecipe, type ControlSize } from '../shared/control.style'
import { attributeVariants, defineRecipe } from '../shared/recipe-variants'
import type { FileInputDragTransitionContext, FileInputEvents, FileInputExpose } from './file-input.contracts'
import UIFileRow from './UIFileRow.vue'

defineOptions({ inheritAttrs: false })
type Transitions = { dragState: FileInputDragTransitionContext }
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
  transition?: TransitionHandler<Transitions>
}>(), { disabled: undefined, readonly: undefined, required: undefined, multiple: undefined, variant: 'compact', size: 'md', clearable: true })

defineEmits<FileInputEvents>()
const events = createComponentEvents<FileInputEvents>()
const report = createTransitionReporter<Transitions>(() => props.transition)

const slots = defineSlots<{
  default?(state: FileInputSlotProps): unknown
  picker?(state: FileInputSlotProps & { dragging: boolean }): unknown
  'file-name'?(state: { file: File }): unknown
}>()

const picker = useTemplateRef<InstanceType<typeof FileInputRoot>>('picker')
let selectionSource: 'programmatic' | 'paste' = 'programmatic'

function selectFiles(files: ArrayLike<File>, source: typeof selectionSource = 'programmatic') {
  const previous = selectionSource
  selectionSource = source
  try {
    return picker.value?.selectFiles(files) ?? false
  } finally {
    selectionSource = previous
  }
}

function reportSelection(files: readonly File[], source: FileInputChangeSource) {
  events.emit('select', { value: files, detail: { source: source === 'programmatic' ? selectionSource : source } })
}
const policy = computed(() => definedControlAttrs({
  accept: props.accept, multiple: props.multiple, maxFiles: props.maxFiles,
  maxFileSize: props.maxFileSize, maxTotalSize: props.maxTotalSize,
  maxAcceptCodeUnits: props.maxAcceptCodeUnits, maxMetadataCodeUnits: props.maxMetadataCodeUnits,
}))
const rootProps = computed(() => {
  const { label, hint, pickerLabel, variant, preview, size, clearable, clearLabel,
    accept, multiple, maxFiles, maxFileSize, maxTotalSize, maxAcceptCodeUnits, maxMetadataCodeUnits, transition: _transition, ...nativeProps } = props
  return definedControlAttrs(nativeProps)
})
const id = useId()
const dragDepth = ref(0)
const fileInputRecipe = defineRecipe({
  slots: {
    root: { class: 'ui-file-input' },
    picker: { class: 'ui-field-control ui-file-input__picker', 'data-layout': 'card' },
    options: { class: 'ui-file-input__options' },
    action: {},
  },
  variants: {
    layout: attributeVariants('options', ['data-layout'], ['compact', 'card']),
    action: { replace: { action: { class: 'ui-file-input__replace' } } },
  },
  defaults: { layout: 'compact' },
})
const styles = computed(() => fileInputRecipe({ layout: props.variant }))
const fileKeys = new WeakMap<File, number>()
let nextFileKey = 0

const errors: Partial<Record<FileInputErrorCode, string>> = {
  'form-file-count-exceeded': '선택할 수 있는 파일 개수를 초과했습니다.',
  'form-file-size-exceeded': '파일 하나가 허용 용량을 초과했습니다.',
  'form-file-total-size-exceeded': '전체 파일 용량이 제한을 초과했습니다.',
  'form-file-type-rejected': '허용되지 않는 파일 형식입니다.',
  'dom.file-input-directory-rejected': '폴더 대신 파일을 선택하세요.',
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

function remove(index: number, state: FileInputSlotProps) {
  if (state.disabled || state.readonly) return
  const next = state.files.filter((_, position) => position !== index)
  const changed = next.length ? selectFiles(next) : picker.value?.clear()
  if (changed) focusTrigger()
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

function canDrop(state: FileInputSlotProps) {
  return state.ready && !state.disabled && !state.readonly && !state.faulted
}

function isDragging(state: FileInputSlotProps) {
  return dragDepth.value > 0 && canDrop(state)
}

function setDragDepth(depth: number, reason: FileInputDragTransitionContext['reason']) {
  const previous = dragDepth.value > 0 ? 'dragging' : 'idle'
  const current = depth > 0 ? 'dragging' : 'idle'
  dragDepth.value = depth
  if (current !== previous) report({ name: 'dragState', previous, current, reason })
}

function trackDrag(event: DragEvent, state: FileInputSlotProps) {
  if (!canDrop(state) || !event.dataTransfer?.types.includes('Files')) return
  const depth = event.type === 'dragenter' ? dragDepth.value + 1 : Math.max(1, dragDepth.value)
  setDragDepth(depth, 'enter')
}

function leaveDrag(event: DragEvent) {
  if (!dragDepth.value) return
  if (event.currentTarget instanceof HTMLElement && event.relatedTarget instanceof Node) {
    const inside = event.currentTarget.contains(event.relatedTarget)
    setDragDepth(inside ? Math.max(1, dragDepth.value - 1) : 0, 'leave')
    return
  }
  setDragDepth(dragDepth.value - 1, 'leave')
}

function paste(event: ClipboardEvent, state: FileInputSlotProps) {
  const files = event.clipboardData?.files
  if (!canDrop(state) || !files?.length) return
  event.preventDefault()
  selectFiles(files, 'paste')
}

defineExpose<FileInputExpose>({
  get element() { return picker.value?.element ?? null },
  get input() { return picker.value?.input ?? null },
  get files() { return picker.value?.files ?? [] },
  open: () => picker.value?.open() ?? false,
  focus: () => picker.value?.focus() ?? false,
  clear: () => picker.value?.clear() ?? false,
  selectFiles: files => selectFiles(files),
  refresh: () => picker.value?.refresh() ?? false,
})
</script>

<template>
  <FileInputRoot ref="picker" v-bind="{ ...rootProps, ...omitComponentListeners($attrs, 'onChange', 'onReject'), policy }" v-slot="state"
    @update:model-value="events.emit('update:modelValue', $event)"
    @change="reportSelection"
    @reject="events.emit('reject', { error: $event })">
    <slot v-if="$slots['default']" v-bind="state" />
    <FileInputDropzone
      v-else
      v-bind="{ ...styles.root, ...inputStateAttrs(state.disabled, state.readonly) }"
      :role="state.readonly && !state.disabled ? 'group' : undefined"
      :aria-label="state.readonly ? label ?? '선택한 파일' : undefined"
      :aria-description="state.readonly ? '읽기 전용' : undefined"
      :tabindex="state.readonly && !state.disabled ? 0 : undefined"
      :data-inline-file="hasInlineFile() || undefined"
      :data-dragging="isDragging(state) || undefined"
      @dragenter="trackDrag($event, state)"
      @dragover="trackDrag($event, state)"
      @dragleave="leaveDrag"
      @dragend="setDragDepth(0, 'cancel')"
      @drop="setDragDepth(0, 'drop')"
      @vue:updated="!canDrop(state) && setDragDepth(0, 'unavailable')"
      @vue:unmounted="setDragDepth(0, 'unavailable')"
      @paste="paste($event, state)"
    >
      <FileInputInput class="ui-file-input__native" tabindex="-1" :aria-label="label" />
      <template v-if="hasInlineFile()">
        <UIFileRow
          :file="state.files[0]"
          :placeholder="state.readonly ? '선택한 파일 없음' : pickerLabel ?? '파일 선택'"
          :size="size"
          :preview="preview"
          v-bind="inputStateAttrs(state.disabled, state.readonly)"
          :aria-invalid="state.error ? 'true' : undefined"
        >
          <template v-if="!state.files.length" #icon><Paperclip /></template>
          <template v-if="$slots['file-name'] && state.files[0]" #name>
            <slot name="file-name" :file="state.files[0]" />
          </template>
          <template v-if="!state.readonly || state.disabled" #picker>
            <FileInputTrigger
              ref="trigger"
              as-child
              :aria-label="state.files[0] ? `${state.files[0].name} 교체` : pickerLabel ?? '파일 선택'"
              :title="state.files[0]?.name"
              :aria-describedby="[hint && `${id}-hint`, state.error && `${id}-error`].filter(Boolean).join(' ') || undefined"
            >
              <UIButton size="sm" variant="ghost" v-bind="fileInputRecipe({ action: state.files[0] ? 'replace' : undefined }).action">
                <template v-if="!state.files[0]" #leading><ChevronRight /></template>
              </UIButton>
            </FileInputTrigger>
          </template>
          <template v-if="clearable && state.files[0] && !state.disabled && !state.readonly" #actions>
            <UIClearButton :label="clearLabel ?? `${state.files[0].name} 제거`" @click="remove(0, state)" />
          </template>
        </UIFileRow>
        <small v-if="hint" :id="`${id}-hint`" class="ui-file-input__hint">{{ hint }}</small>
      </template>
      <template v-else>
        <FileInputTrigger
          v-if="$slots['picker'] && (!state.readonly || state.disabled)"
          ref="trigger"
          as-child
          v-bind="definedControlAttrs({
            'aria-label': pickerLabel,
            'aria-describedby': [hint && `${id}-hint`, state.error && `${id}-error`].filter(Boolean).join(' ') || undefined,
            'aria-invalid': state.error ? 'true' : undefined,
          })"
        >
          <slot name="picker" v-bind="{ ...state, dragging: isDragging(state) }" />
        </FileInputTrigger>
        <div v-else-if="variant === 'card' && (!state.readonly || state.disabled)"
          class="ui-file-input__card" v-bind="controlRecipe({ size }).root">
          <FileInputTrigger
            ref="trigger"
            v-bind="{ ...styles.picker, ...controlRecipe({ size }).root }"
            :data-dragging="isDragging(state) || undefined"
            :data-has-files="state.files.length > 0 || undefined"
            :data-ui-readonly="state.readonly || undefined"
            :aria-labelledby="`${id}-picker-label`"
            :aria-describedby="[`${id}-instructions`, hint && `${id}-hint`, state.error && `${id}-error`].filter(Boolean).join(' ')"
            :aria-invalid="state.error ? 'true' : undefined"
          />
          <div class="ui-file-input__card-copy">
            <ArrowDownToLine v-if="isDragging(state)" class="ui-file-input__mark" aria-hidden="true" />
            <CircleCheck v-else-if="state.files.length && !state.error" class="ui-file-input__mark" aria-hidden="true" />
            <Paperclip v-else class="ui-file-input__mark" aria-hidden="true" />
            <strong :id="`${id}-picker-label`">{{ isDragging(state) ? '파일을 놓으세요' : pickerLabel ?? (state.files.length ? '다시 선택' : '파일 선택') }}</strong>
            <span :id="`${id}-instructions`" class="ui-file-input__hint">
              {{ state.disabled ? '파일 선택 비활성화' : state.files.length ? `${state.files.length}개 선택됨` : '파일을 끌어 놓거나 붙여넣을 수 있어요.' }}
            </span>
            <small v-if="hint" :id="`${id}-hint`" class="ui-file-input__hint">{{ hint }}</small>
          </div>
        </div>
        <div
          v-if="hasSeparateSummary(state) || clearable && state.files.length > 1 && !state.disabled"
          v-bind="styles.options"
        >
          <div class="ui-file-input__controls">
            <template v-if="hasSeparateSummary(state)">
              <FileInputTrigger
                v-if="!$slots['picker'] && (!state.readonly || state.disabled)"
                ref="trigger"
                as-child
                :aria-describedby="[hint && `${id}-hint`, state.error && `${id}-error`].filter(Boolean).join(' ') || undefined"
                :aria-invalid="state.error ? 'true' : undefined"
              >
                <UIButton :size="size" variant="outline">
                  <template #leading><Paperclip /></template>
                  {{ pickerLabel ?? (state.files.length ? '다시 선택' : '파일 선택') }}
                </UIButton>
              </FileInputTrigger>
              <span class="ui-file-input__status" role="status">
                <CircleCheck v-if="state.files.length && !state.error" aria-hidden="true" />
                {{ state.files.length ? `${state.files.length}개 선택됨` : '선택한 파일 없음' }}
              </span>
            </template>
            <FileInputClear v-if="clearable && state.files.length > 1 && !state.readonly && !state.disabled" as-child>
              <UIClearButton :label="clearLabel ?? '파일 모두 지우기'" @click="focusTrigger" />
            </FileInputClear>
          </div>
          <small v-if="hasSeparateSummary(state) && hint" :id="`${id}-hint`" class="ui-file-input__hint">{{ hint }}</small>
        </div>
      </template>
      <span v-if="variant === 'compact' && !$slots['picker'] && isDragging(state)" class="ui-file-input__drop-feedback" aria-hidden="true">
        <ArrowDownToLine />
        파일을 놓으세요
      </span>
      <div class="ui-file-input__section" :data-open="!!state.error || undefined">
        <Transition name="ui-file-section" @before-leave="hideLeavingSection">
          <p v-if="state.error" :id="`${id}-error`" class="ui-file-input__error" role="alert">
            <CircleAlert aria-hidden="true" />
            <span>{{ errors[state.error.code] ?? '파일을 선택하지 못했습니다.' }}</span>
          </p>
        </Transition>
      </div>
      <div v-if="!hasInlineFile()" class="ui-file-input__section" :data-open="state.files.length > 0 || undefined">
        <Transition name="ui-file-section" @before-leave="hideLeavingSection">
          <TransitionGroup v-if="state.files.length" tag="ul" name="ui-file" class="ui-file-input__files" aria-label="선택한 파일">
            <li v-for="({ file, key }, index) in fileRows(state.files)" :key="key">
              <UIFileRow :file="file" :size="size" :preview="preview" v-bind="inputStateAttrs(state.disabled, state.readonly)">
                <template v-if="$slots['file-name']" #name><slot name="file-name" :file="file" /></template>
                <template v-if="clearable && !state.disabled && !state.readonly" #actions>
                  <UIClearButton :label="(state.files.length === 1 ? clearLabel : undefined) ?? `${file.name} 제거`" @click="remove(index, state)" />
                </template>
              </UIFileRow>
            </li>
          </TransitionGroup>
        </Transition>
      </div>
    </FileInputDropzone>
  </FileInputRoot>
</template>
