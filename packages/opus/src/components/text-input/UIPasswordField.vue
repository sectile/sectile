<script setup lang="ts">
import { HideIcon, ShowIcon } from '../shared/icons'
import {
  PasswordFieldInput, PasswordFieldRoot, PasswordFieldToggle,
  type PasswordFieldAutocomplete, type PasswordFieldRevealChange, type PasswordFieldRootProps,
} from '@sectile/vue/password-field'
import { useTemplateRef } from 'vue'
import UIIconButton from '../button/UIIconButton.vue'
import type { ControlEdgeProps, ControlEdgeSlots } from '../shared/control-edge'
import { definedProps, innerAttrs, useInputState, type FormControlProps } from '../shared/control.attributes'
import type { ControlSize } from '../shared/control.style'
import { useFormFieldLabel } from '../shared/field-label'
import { useMessages } from '../shared/opus.messages'
import { provideNativeTextMessages, textElementIn } from './text-field.composition'
import type { InputFieldExpose } from './text-input.contracts'
import { textInputMessages } from './text-input.messages'
import UITextFieldFrame from './UITextFieldFrame.vue'

defineOptions({ inheritAttrs: false })
defineSlots<ControlEdgeSlots>()

const {
  size = 'md', variant = 'outline', disabled = undefined, readonly = undefined, required = undefined, label, icon, trailingIcon,
  revealable = true, revealed = undefined, defaultRevealed = undefined, concealOn, ...fieldProps
} = defineProps<FormControlProps & Pick<PasswordFieldRootProps, 'concealOn'> & ControlEdgeProps & {
  id?: string
  modelValue?: string
  defaultValue?: string
  /** Browsers and password managers fill and suggest from it: `current-password` signs in, `new-password` creates one. */
  autocomplete: PasswordFieldAutocomplete
  placeholder?: string | undefined
  disabled?: boolean | undefined
  readonly?: boolean | undefined
  label?: string
  size?: ControlSize
  variant?: 'outline' | 'soft'
  /** Offers the button that shows the password. Without it the browser's own control, if any, stays. */
  revealable?: boolean
  /** Whether the password is shown (`v-model:revealed`). The field conceals itself on submit, reset and page hide. */
  revealed?: boolean | undefined
  defaultRevealed?: boolean | undefined
}>()

const emit = defineEmits<{
  'update:modelValue': [value: string]
  'update:revealed': [revealed: boolean, details: PasswordFieldRevealChange]
}>()
const frame = useTemplateRef<InstanceType<typeof UITextFieldFrame>>('frame')
const messages = useMessages('textInput', textInputMessages)
provideNativeTextMessages()
// Without its own `label` the toggle is named after the label of the enclosing form field, so two fields differ.
const fieldLabel = useFormFieldLabel()
const state = useInputState({ get disabled() { return disabled }, get readonly() { return readonly } })
defineExpose<InputFieldExpose>({
  get element() { return textElementIn(frame.value?.$el) as HTMLInputElement | undefined },
  focus(options) { textElementIn(frame.value?.$el)?.focus(options) },
})

function inputBindings(attrs: Record<string, unknown>) {
  return {
    ...innerAttrs(attrs),
    ...(label !== undefined ? { 'aria-label': label } : {}),
    ...definedProps({ ...fieldProps, required }),
    // The browser's own reveal control in Edge would sit next to the toggle.
    ...(revealable ? { 'data-revealable': true } : {}),
    'onUpdate:modelValue': (next: string) => emit('update:modelValue', next),
  }
}
</script>

<template>
  <PasswordFieldRoot
    as-child
    v-bind="definedProps({ revealed, defaultRevealed, concealOn, disabled, readonly })"
    @update:revealed="(next, details) => emit('update:revealed', next, details)"
  >
    <UITextFieldFrame
      ref="frame"
      :size="size"
      :variant="variant"
      :icon="icon"
      :trailing-icon="trailingIcon"
      :disabled="state.disabled.value"
      :readonly="state.readonly.value"
      :class="$attrs.class"
      :style="$attrs.style"
    >
      <template v-if="$slots['leading']" #leading><slot name="leading" /></template>
      <PasswordFieldInput v-bind="inputBindings($attrs)" class="opus-input__control" />
      <template v-if="$slots['trailing']" #trailing><slot name="trailing" /></template>
      <template v-if="revealable" #action>
        <PasswordFieldToggle v-slot="{ revealed: shown }" as-child :label="messages.showPassword(label ?? fieldLabel())">
          <UIIconButton layout="field-action" variant="ghost" :size="size" :icon="shown ? ShowIcon : HideIcon"
            :label="messages.showPassword(label ?? fieldLabel())" />
        </PasswordFieldToggle>
      </template>
    </UITextFieldFrame>
  </PasswordFieldRoot>
</template>
