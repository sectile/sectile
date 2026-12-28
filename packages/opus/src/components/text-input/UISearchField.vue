<script setup lang="ts">
import { SearchIcon } from '../shared/icons'
import { SearchField, type SearchFieldProps, type SearchFieldSearchDetails } from '@sectile/vue/search-field'
import { useTemplateRef, type Component } from 'vue'
import type { ClearableProps } from '../clear/clearable'
import UISpinner from '../progress/UISpinner.vue'
import type { ControlEdgeProps, ControlEdgeSlots } from '../shared/control-edge'
import { definedProps, innerAttrs, useInputState, type FormControlProps } from '../shared/control.attributes'
import type { ControlSize } from '../shared/control.style'
import UIItemIcon from '../shared/UIItemIcon.vue'
import { useMessages } from '../shared/opus.messages'
import { provideNativeTextMessages, textElementIn, useFieldText } from './text-field.composition'
import type { ClearableInputFieldExpose } from './text-input.contracts'
import { textInputMessages } from './text-input.messages'
import UITextFieldFrame from './UITextFieldFrame.vue'

defineOptions({ inheritAttrs: false })
defineSlots<ControlEdgeSlots>()

const { size = 'md', variant = 'outline', disabled = undefined, readonly = undefined, required = undefined, clearable = true, clearLabel, label, icon, trailingIcon, loading, ...fieldProps } = defineProps<
  Omit<SearchFieldProps, 'name' | 'form' | 'disabled' | 'readonly'> & FormControlProps & ClearableProps & Omit<ControlEdgeProps, 'icon'> & {
    id?: string
    disabled?: boolean | undefined
    readonly?: boolean | undefined
    label?: string
    /** Replaces the search icon in front of the text. */
    icon?: Component | undefined
    /** Shows that a request is running. The field sets no busy state: the results region the application owns does. */
    loading?: boolean
    size?: ControlSize
    variant?: 'outline' | 'soft'
  }
>()

const emit = defineEmits<{
  'update:modelValue': [value: string]
  'search': [details: SearchFieldSearchDetails]
}>()
const control = useTemplateRef<InstanceType<typeof SearchField>>('control')
const frame = useTemplateRef<InstanceType<typeof UITextFieldFrame>>('frame')
const messages = useMessages('textInput', textInputMessages)
provideNativeTextMessages()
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
    ...innerAttrs(attrs),
    ...(label !== undefined ? { 'aria-label': label } : {}),
    ...definedProps({ ...fieldProps, disabled, readonly, required }),
    'onUpdate:modelValue': (next: string) => emit('update:modelValue', next),
    'onSearch': (details: SearchFieldSearchDetails) => emit('search', details),
  }
}
</script>

<template>
  <UITextFieldFrame
    ref="frame"
    :size="size"
    :variant="variant"
    :icon="icon ?? SearchIcon"
    :disabled="state.disabled.value"
    :readonly="state.readonly.value"
    :clearable="clearable"
    :can-clear="canClear"
    :clear-label="clearLabel"
    :data-loading="loading || undefined"
    :class="$attrs.class"
    :style="$attrs.style"
    @clear="clearFromButton"
  >
    <template v-if="$slots['leading']" #leading><slot name="leading" /></template>
    <SearchField ref="control" v-bind="fieldBindings($attrs)" class="opus-input__control" @snapshot-change="sync" />
    <template v-if="loading || trailingIcon || $slots['trailing']" #trailing>
      <UISpinner v-if="loading" :label="messages.searching" />
      <slot name="trailing"><UIItemIcon :icon="trailingIcon" /></slot>
    </template>
  </UITextFieldFrame>
</template>
