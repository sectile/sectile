<script setup lang="ts" generic="Value extends string | number = string">
import { TextField, type TextFieldProps } from '@sectile/vue/text'
import { computed, useTemplateRef, type Component } from 'vue'
import { definedProps, useInputState, type FormControlProps } from '../shared/control.attributes'
import type { ClearableProps } from '../clear/clearable'
import { fieldRecipe, type ControlSize } from '../shared/control.style'
import { provideNativeTextMessages, textElementIn, useFieldText } from './text-field.composition'
import type { TextFieldExpose } from './text-input.contracts'
import UITextFieldFrame from './UITextFieldFrame.vue'

defineOptions({ inheritAttrs: false })
defineSlots<{
  leading?(): unknown
  trailing?(): unknown
}>()

const { size = 'md', variant = 'outline', disabled = undefined, readonly = undefined, required = undefined, clearable, clearLabel, label, icon, rows, maxRows, ...fieldProps } = defineProps<
  Omit<TextFieldProps, 'modelValue' | 'name' | 'form' | 'required' | 'placeholder' | 'type'> & FormControlProps & ClearableProps & {
    id?: string
    placeholder?: string | undefined
    label?: string
    icon?: Component
    modelValue?: Value
    size?: ControlSize
    variant?: 'outline' | 'soft'
    rows?: number
    /** With `multiline`, the field grows with its text from `rows` to this many lines, then scrolls. */
    maxRows?: number
  }
>()

const emit = defineEmits<{ 'update:modelValue': [value: Value] }>()
const control = useTemplateRef<InstanceType<typeof TextField>>('control')
const state = useInputState({ get disabled() { return disabled }, get readonly() { return readonly } })
// The server render reads the initial value; the text field then reports each settled draft,
// including controlled updates, form resets and accepted clears.
const { canClear, element, focus, sync, clearFromButton } = useFieldText({
  control,
  element: () => textElementIn(control.value?.$el),
  initial: () => String(fieldProps.modelValue ?? fieldProps.defaultValue ?? ''),
  clearable: () => clearable,
  editable: state.editable,
})
provideNativeTextMessages()
defineExpose<TextFieldExpose>({
  control,
  get element() { return element() },
  focus,
})

// Browsers without `field-sizing` keep the height of `rows`.
const growth = computed(() => fieldProps.multiline && maxRows !== undefined
  ? { '--opus-text-rows': rows ?? 2, '--opus-text-max-rows': Math.max(maxRows, rows ?? 2) } : undefined)

function inputBindings(attrs: Record<string, unknown>) {
  const { class: _class, style: _style, ...inputAttrs } = attrs
  return {
    ...inputAttrs,
    ...(label !== undefined ? { 'aria-label': label } : {}),
    ...definedProps({ ...fieldProps, disabled, readonly, required, rows: fieldProps.multiline ? rows : undefined }),
    ...(fieldProps.multiline && maxRows !== undefined ? { 'data-opus-text-grows': '' } : {}),
    'onUpdate:modelValue': (next: string | number) => emit('update:modelValue', next as Value),
  }
}

</script>

<template>
  <UITextFieldFrame
    v-if="icon || $slots['leading'] || $slots['trailing'] || clearable"
    :size="size"
    :variant="variant"
    :icon="icon"
    :disabled="state.disabled.value"
    :readonly="state.readonly.value"
    :clearable="clearable"
    :can-clear="canClear"
    :clear-label="clearLabel"
    :class="$attrs.class"
    :style="[growth, $attrs.style]"
    @clear="clearFromButton"
  >
    <template v-if="$slots['leading']" #leading><slot name="leading" /></template>
    <TextField ref="control" v-bind="inputBindings($attrs)" class="opus-input__control" @snapshot-change="sync" />
    <template v-if="$slots['trailing']" #trailing><slot name="trailing" /></template>
  </UITextFieldFrame>
  <TextField
    v-else
    ref="control"
    v-bind="{ ...inputBindings($attrs), ...fieldRecipe({ layout: 'input', size, appearance: variant }).root }"
    :class="$attrs.class"
    :style="[growth, $attrs.style]"
  />
</template>

<style scoped>
.opus-input {
  inline-size: 100%;
}

.opus-input:where(textarea),
.opus-input__control:where(textarea) {
  resize: vertical;
}

@supports (field-sizing: content) {
  [data-opus-text-grows] {
    --opus-text-frame: calc(2 * (var(--opus-control-size-padding-block) + var(--opus-frame-border-width)));

    field-sizing: content;
    min-block-size: calc(var(--opus-text-rows) * 1lh + var(--opus-text-frame));
    max-block-size: calc(var(--opus-text-max-rows) * 1lh + var(--opus-text-frame));
    resize: none;
  }

  /* Inside a frame the frame carries the padding and the line. */
  .opus-input__control[data-opus-text-grows] { --opus-text-frame: 0px; }
}
</style>
