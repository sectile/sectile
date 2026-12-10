<script setup lang="ts" generic="Value extends string | number = string">
import { TextField, type TextFieldProps } from '@sectile/vue/text'
import { provideFormControlReset } from '@sectile/vue/form-boundary'
import { computed, nextTick, ref, useTemplateRef, watch, type Component } from 'vue'
import { defineComponentHandlers } from '../../component-handlers'
import UIClearButton from '../clear/UIClearButton.vue'
import type { ClearableProps } from '../clear/clearable'
import { definedControlAttrs, useInputState, type FormControlProps } from '../shared/control.attributes'
import { fieldRecipe, type ControlSize } from '../shared/control.style'
import UIItemIcon from '../shared/UIItemIcon.vue'
import type { InputExpose } from './text-input.contracts'

defineOptions({ inheritAttrs: false })
defineSlots<{
  leading?(): unknown
  trailing?(): unknown
}>()

const { size = 'md', variant = 'outline', disabled = undefined, readonly = undefined, required = undefined, clearable, clearLabel, label, icon, rows, ...fieldProps } = defineProps<
  Omit<TextFieldProps, 'modelValue' | 'name' | 'form' | 'required' | 'placeholder'> & FormControlProps & ClearableProps & {
    id?: string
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
const state = useInputState({ get disabled() { return disabled }, get readonly() { return readonly } })
const initialText = String(fieldProps.defaultValue ?? '')
const text = ref(String(fieldProps.modelValue ?? initialText))
const canClear = computed(() => clearable && text.value !== '' && state.editable.value)
watch(() => fieldProps.modelValue, value => {
  if (value !== undefined) text.value = String(value)
})
provideFormControlReset(() => { text.value = String(fieldProps.modelValue ?? initialText) })

function syncText(event: Event) {
  const input = event.target
  if (input instanceof HTMLInputElement || input instanceof HTMLTextAreaElement) text.value = input.value
}

const clearHandlers = defineComponentHandlers(UIClearButton, {
  async click() {
    if (!canClear.value || !control.value?.clear()) return
    text.value = ''
    await nextTick()
    const input = inputElement()
    if (input) text.value = input.value
    focus({ preventScroll: true })
  },
})

const textHandlers = defineComponentHandlers(TextField, {
  'update:modelValue'(next) {
    text.value = String(next)
    emit('update:modelValue', next as Value)
  },
})

function inputBindings(attrs: Record<string, unknown>) {
  const { class: _class, style: _style, ...inputAttrs } = attrs
  return {
    ...inputAttrs,
    ...(label !== undefined ? { 'aria-label': label } : {}),
    ...definedControlAttrs({ ...fieldProps, disabled, readonly, required, rows: fieldProps.multiline ? rows : undefined }),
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
    <div v-if="icon || $slots['leading']" class="ui-input__slot ui-input__slot--leading">
      <slot name="leading"><UIItemIcon :icon="icon" /></slot>
    </div>
    <TextField ref="control" v-bind="inputBindings($attrs)" class="ui-input__control" @input="syncText" @change="syncText" />
    <UIClearButton v-if="clearable" :visible="canClear" :label="clearLabel" v-bind="clearHandlers" />
    <div v-if="$slots['trailing']" class="ui-input__slot ui-input__slot--trailing"><slot name="trailing" /></div>
  </div>
  <TextField
    v-else
    ref="control"
    v-bind="{ ...inputBindings($attrs), ...fieldRecipe({ layout: 'input', size, appearance: variant }).root }"
    :class="$attrs.class"
    :style="$attrs.style"
    @input="syncText"
    @change="syncText"
  />
</template>

<style scoped>
.ui-input {
  inline-size: 100%;
}

.ui-input--with-slots {
  display: flex;
  align-items: center;
  gap: var(--ui-space-sm);
  padding-block: var(--ui-frame-padding);
}

.ui-input--with-slots:has(> textarea) {
  align-items: flex-start;
}

.ui-input--with-slots[data-size="sm"] {
  padding-inline: var(--ui-space-sm);
}

.ui-input--with-slots:has(> .ui-input__slot--leading > :is(button, .ui-button)) {
  padding-inline-start: var(--ui-frame-padding);
}

.ui-input--with-slots:has(> .ui-input__slot--trailing > :is(button, .ui-button)) {
  padding-inline-end: var(--ui-frame-padding);
}

.ui-input--with-slots:has(> .ui-clear-button):not(:has(> .ui-input__slot--trailing)) {
  padding-inline-end: var(--ui-frame-padding);
}

.ui-input[data-clearable] input::-webkit-search-cancel-button {
  display: none;
}

.ui-input:where(textarea),
.ui-input__control:where(textarea) {
  resize: vertical;
}

.ui-input__slot {
  display: inline-flex;
  align-items: center;
  min-inline-size: 0;
  color: var(--ui-color-text-muted);
  overflow-wrap: anywhere;
}

</style>
