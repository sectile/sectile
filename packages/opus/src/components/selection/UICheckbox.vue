<script setup lang="ts">
import { CheckboxIndicator, CheckboxRoot, type CheckboxSlotProps, type CheckboxValue as SectileCheckboxValue } from '@sectile/vue/checkbox'
import { mergeProps, useId, type Component } from 'vue'
import { provideRequiredMessage } from '../form/required-message'
import { definedProps, useInputState, type FormControlProps } from '../shared/control.attributes'
import UICheckboxBox from './UICheckboxBox.vue'
import UIItemIcon from '../shared/UIItemIcon.vue'
import { choiceRecipe, type ControlSize } from '../shared/control.style'

export type CheckboxValue = SectileCheckboxValue

defineOptions({ inheritAttrs: false, __sectileFormLabelMode: 'labelledby' })

const {
  label,
  icon,
  description,
  size,
  modelValue = undefined,
  disabled = undefined,
  readonly = undefined,
  required = undefined,
  ...controlProps
} = defineProps<{
  label?: string
  icon?: Component
  description?: string
  size?: ControlSize
  modelValue?: CheckboxValue
  defaultValue?: CheckboxValue
  disabled?: boolean
  readonly?: boolean
  value?: string
} & FormControlProps>()

const emit = defineEmits<{ 'update:modelValue': [value: CheckboxValue] }>()
defineSlots<{
  label?(state: CheckboxSlotProps): unknown
  indicator?(state: CheckboxSlotProps): unknown
}>()
const id = useId()
provideRequiredMessage(messages => messages.requiredCheck)
const state = useInputState({ get disabled() { return disabled }, get readonly() { return readonly }, get required() { return required } })
</script>

<template>
  <CheckboxRoot
    v-bind="mergeProps(definedProps({
      ...$attrs,
      ...controlProps,
      disabled,
      readonly,
      required: state.required.value && state.editable.value,
      'aria-labelledby': $attrs['aria-labelledby'] ?? (label || $slots['label'] ? `${id}-label` : undefined),
      'aria-describedby': [$attrs['aria-describedby'], description && `${id}-description`].filter(Boolean).join(' ') || undefined,
    }), choiceRecipe({ control: 'checkbox', size }).root, modelValue === undefined ? {} : { modelValue })"
    v-slot="state"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <CheckboxIndicator aria-hidden="true" force-present>
      <UICheckboxBox>
        <template v-if="$slots['indicator']" #default>
          <slot v-if="state.isChecked || state.isIndeterminate" name="indicator" v-bind="state" />
        </template>
      </UICheckboxBox>
    </CheckboxIndicator>
    <UIItemIcon v-if="icon" :icon="icon" />
    <span v-if="label || $slots['label'] || description" class="opus-choice__copy">
      <span v-if="label || $slots['label']" :id="`${id}-label`" class="opus-choice__label"><slot name="label" v-bind="state">{{ label }}</slot></span>
      <span v-if="description" :id="`${id}-description`" class="opus-choice__description">
        {{ description }}
      </span>
    </span>
  </CheckboxRoot>
</template>
