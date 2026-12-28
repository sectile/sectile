<script setup lang="ts">
import { URLField, type URLFieldIssue, type URLFieldProps } from '@sectile/vue/url-field'
import { useTemplateRef } from 'vue'
import type { ClearableProps } from '../clear/clearable'
import type { ControlEdgeProps, ControlEdgeSlots } from '../shared/control-edge'
import { definedProps, innerAttrs, useInputState, type FormControlProps } from '../shared/control.attributes'
import type { ControlSize } from '../shared/control.style'
import { textElementIn, useFieldText, useIssueMessages } from './text-field.composition'
import type { ClearableInputFieldExpose } from './text-input.contracts'
import UITextFieldFrame from './UITextFieldFrame.vue'

defineOptions({ inheritAttrs: false })
defineSlots<ControlEdgeSlots>()

const { size = 'md', variant = 'outline', disabled = undefined, readonly = undefined, required = undefined, clearable, clearLabel, label, icon, trailingIcon, ...fieldProps } = defineProps<
  Omit<URLFieldProps, 'name' | 'form' | 'required' | 'disabled' | 'readonly' | 'messages'> & FormControlProps & ClearableProps & ControlEdgeProps & {
    id?: string
    disabled?: boolean | undefined
    readonly?: boolean | undefined
    label?: string
    size?: ControlSize
    variant?: 'outline' | 'soft'
  }
>()

const emit = defineEmits<{
  'update:modelValue': [value: string]
  issueChange: [issue: URLFieldIssue | null]
}>()
const control = useTemplateRef<InstanceType<typeof URLField>>('control')
const frame = useTemplateRef<InstanceType<typeof UITextFieldFrame>>('frame')
const messages = useIssueMessages()
const state = useInputState({ get disabled() { return disabled }, get readonly() { return readonly } })
const { canClear, element, focus, sync, clear, clearFromButton } = useFieldText({
  control,
  element: () => textElementIn(frame.value?.$el),
  initial: () => fieldProps.modelValue ?? fieldProps.defaultValue ?? '',
  clearable: () => clearable,
  editable: state.editable,
})
defineExpose<ClearableInputFieldExpose>({
  get element() { return element() as HTMLInputElement | undefined },
  focus,
  clear,
})

function fieldBindings(attrs: Record<string, unknown>) {
  return {
    // A web address is left-to-right text, also in a right-to-left page.
    dir: 'ltr',
    // The drawn prefix is hidden from assistive technology, so the input itself describes it.
    ...(fieldProps.scheme === undefined ? {} : { 'aria-description': `${fieldProps.scheme}://` }),
    ...innerAttrs(attrs),
    ...(label !== undefined ? { 'aria-label': label } : {}),
    ...definedProps({ ...fieldProps, disabled, readonly, required }),
    'messages': messages.value,
    'onUpdate:modelValue': (next: string) => emit('update:modelValue', next),
    'onIssueChange': (issue: URLFieldIssue | null) => emit('issueChange', issue),
  }
}
</script>

<template>
  <UITextFieldFrame
    ref="frame"
    :size="size"
    :variant="variant"
    :icon="icon"
    :trailing-icon="trailingIcon"
    :prefix="fieldProps.scheme === undefined ? undefined : `${fieldProps.scheme}://`"
    :disabled="state.disabled.value"
    :readonly="state.readonly.value"
    :clearable="clearable"
    :can-clear="canClear"
    :clear-label="clearLabel"
    :class="$attrs.class"
    :style="$attrs.style"
    @clear="clearFromButton"
  >
    <template v-if="$slots['leading']" #leading><slot name="leading" /></template>
    <URLField ref="control" v-bind="fieldBindings($attrs)" class="opus-input__control" @snapshot-change="sync" />
    <template v-if="$slots['trailing']" #trailing><slot name="trailing" /></template>
  </UITextFieldFrame>
</template>
