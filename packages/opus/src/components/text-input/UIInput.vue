<script setup lang="ts" generic="Value extends string | number = string">
import { TextField, type TextFieldProps } from '@sectile/vue/text'
import { computed, ref, useTemplateRef, warn, watch, type Component } from 'vue'
import { defineComponentHandlers } from '../../component-handlers'
import UIClearButton from '../clear/UIClearButton.vue'
import type { ClearableProps } from '../clear/clearable'
import { definedProps, useInputState, type FormControlProps } from '../shared/control.attributes'
import { fieldRecipe, type ControlSize } from '../shared/control.style'
import UIItemIcon from '../shared/UIItemIcon.vue'
import { resolveInputType, type InputExpose, type InputType } from './text-input.contracts'

defineOptions({ inheritAttrs: false })
defineSlots<{
  leading?(): unknown
  trailing?(): unknown
}>()

const { size = 'md', variant = 'outline', disabled = undefined, readonly = undefined, required = undefined, clearable, clearLabel, label, icon, rows, ...fieldProps } = defineProps<
  Omit<TextFieldProps, 'modelValue' | 'name' | 'form' | 'required' | 'placeholder' | 'type'> & FormControlProps & ClearableProps & {
    id?: string
    /**
     * A text-like element type. Numbers use `NumberField` and dates and times the temporal fields; any other
     * type warns in development and renders as `text`.
     */
    type?: InputType
    placeholder?: string | undefined
    label?: string
    icon?: Component
    modelValue?: Value
    size?: ControlSize
    variant?: 'outline' | 'soft'
    rows?: number
  }
>()

const emit = defineEmits<{ 'update:modelValue': [value: Value] }>()
const control = useTemplateRef<InstanceType<typeof TextField>>('control')
defineExpose<InputExpose>({
  control,
  get element() { return inputElement() },
  focus,
})
watch(() => fieldProps.type, type => {
  if (resolveInputType(type) !== type) {
    warn(`Input does not render type="${type}": it renders a text input instead. Use NumberField for numbers, a temporal field for dates and times, or build a native control with defineStyleRecipe.`)
  }
}, { immediate: true })
const state = useInputState({ get disabled() { return disabled }, get readonly() { return readonly } })
// The server render reads the initial value; the text field then reports each settled draft,
// including controlled updates, form resets and accepted clears.
const text = ref(String(fieldProps.modelValue ?? fieldProps.defaultValue ?? ''))
const canClear = computed(() => clearable && text.value !== '' && state.editable.value)

function syncText() {
  const snapshot = control.value?.getTextSnapshot()
  if (snapshot) text.value = snapshot.text
}

const clearHandlers = defineComponentHandlers(UIClearButton, {
  click() {
    if (!canClear.value || !control.value?.clear()) return
    focus({ preventScroll: true })
  },
})

const textHandlers = defineComponentHandlers(TextField, {
  'update:modelValue'(next) {
    emit('update:modelValue', next as Value)
  },
})

function inputBindings(attrs: Record<string, unknown>) {
  const { class: _class, style: _style, ...inputAttrs } = attrs
  const type = resolveInputType(fieldProps.type)
  return {
    ...inputAttrs,
    ...(label !== undefined ? { 'aria-label': label } : {}),
    ...definedProps({ ...fieldProps, type, disabled, readonly, required, rows: fieldProps.multiline ? rows : undefined }),
    ...textHandlers,
  }
}

function inputElement() {
  const element = control.value?.$el
  if (element && (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement)) return element
  return undefined
}

function focus(options?: FocusOptions) {
  const element = control.value?.$el
  if (element && element instanceof HTMLElement) element.focus(options)
}

function focusFromFrame(event: MouseEvent) {
  if (state.disabled.value || event.defaultPrevented) return

  for (const target of event.composedPath()) {
    if (target === event.currentTarget) break
    if (target instanceof Element && target.matches(
      "input, textarea, select, button, a[href], label, summary, audio[controls], video[controls], [tabindex], [contenteditable]:not([contenteditable='false']), [role='button'], [role='link']",
    )) return
  }

  focus()
}
</script>

<template>
  <div
    v-if="icon || $slots['leading'] || $slots['trailing'] || clearable"
    v-bind="{ ...state.attrs.value, ...fieldRecipe({
      layout: 'inset', size, appearance: variant, clear: clearable ? 'enabled' : undefined,
    }).root }"
    :class="$attrs.class"
    :style="$attrs.style"
    @click="focusFromFrame"
  >
    <div v-if="icon || $slots['leading']" class="opus-input__slot opus-input__slot--leading">
      <slot name="leading"><UIItemIcon :icon="icon" /></slot>
    </div>
    <TextField ref="control" v-bind="inputBindings($attrs)" class="opus-input__control" @snapshot-change="syncText" />
    <UIClearButton v-if="clearable" :visible="canClear" :label="clearLabel" v-bind="clearHandlers" />
    <div v-if="$slots['trailing']" class="opus-input__slot opus-input__slot--trailing"><slot name="trailing" /></div>
  </div>
  <TextField
    v-else
    ref="control"
    v-bind="{ ...inputBindings($attrs), ...fieldRecipe({ layout: 'input', size, appearance: variant }).root }"
    :class="$attrs.class"
    :style="$attrs.style"
  />
</template>

<style scoped>
.opus-input {
  inline-size: 100%;
}

.opus-input--with-slots {
  display: flex;
  align-items: center;
  gap: var(--opus-space-sm);
  padding-block: var(--opus-frame-padding);
}

.opus-input--with-slots:has(> textarea) {
  align-items: flex-start;
}

.opus-input--with-slots[data-size="sm"] {
  padding-inline: var(--opus-space-sm);
}

.opus-input--with-slots:has(> .opus-input__slot--leading > :is(button, .opus-button)) {
  padding-inline-start: var(--opus-frame-padding);
}

.opus-input--with-slots:has(> .opus-input__slot--trailing > :is(button, .opus-button)) {
  padding-inline-end: var(--opus-frame-padding);
}

.opus-input--with-slots:has(> .opus-clear-button):not(:has(> .opus-input__slot--trailing)) {
  padding-inline-end: var(--opus-frame-padding);
}

.opus-input[data-clearable] input::-webkit-search-cancel-button {
  display: none;
}

.opus-input:where(textarea),
.opus-input__control:where(textarea) {
  resize: vertical;
}

.opus-input__slot {
  display: inline-flex;
  align-items: center;
  min-inline-size: 0;
  color: var(--opus-color-text-muted);
  overflow-wrap: anywhere;
}

</style>
