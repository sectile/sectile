<script setup lang="ts">
import { ToggleButton, type ToggleButtonProps, type ToggleButtonSlotProps } from '@sectile/vue/toggle-button'
import type { SetupContext } from 'vue'
import { interactionStyleAttributes } from '../../styles/interaction.state'
import { useControlValue } from '../shared/control-model'
import type { FormControlProps } from '../shared/control.attributes'
import { useCompositeValueForm } from '../form/composite-value'
import UIButton, { type UIButtonProps } from './UIButton.vue'

defineOptions({ inheritAttrs: false, __sectileFormLabelMode: 'labelledby' })
const props = withDefaults(defineProps<
  Omit<ToggleButtonProps, 'as' | 'asChild' | 'modelValue' | 'disabled' | 'readonly'> & FormControlProps & {
    modelValue?: boolean | undefined
    disabled?: boolean | undefined
    readonly?: boolean | undefined
    value?: string
  } & Pick<UIButtonProps, 'size' | 'variant' | 'label' | 'icon' | 'trailingIcon' | 'layout'>
>(), { modelValue: undefined, disabled: undefined, readonly: undefined, required: undefined, value: 'on' })
const emit = defineEmits<{ 'update:modelValue': [pressed: boolean] }>()
defineSlots<{
  default?(state: ToggleButtonSlotProps): unknown
  leading?(state: ToggleButtonSlotProps): unknown
  trailing?(state: ToggleButtonSlotProps): unknown
}>()
const pressed = useControlValue(() => props.modelValue, props.defaultValue ?? false, value => emit('update:modelValue', value))
const renderForm = useCompositeValueForm(props, {
  values: () => pressed.value.value ? [props.value] : [],
  focus: 'button',
  reset: pressed.reset,
  requiredMessage: '이 옵션을 켜세요.',
})
function FormValue(_: unknown, { slots }: SetupContext) {
  return renderForm(bindings => slots['default']?.(bindings)[0])
}
</script>

<template>
  <FormValue v-slot="bindings">
    <ToggleButton
      v-bind="{ ...bindings, ...$attrs, disabled: bindings.disabled, readonly: bindings.readonly }"
      v-slot="state"
      :model-value="pressed.value.value"
      as-child
      @update:model-value="pressed.set"
    >
      <UIButton v-bind="interactionStyleAttributes({ ...state, selected: state.pressed })"
        :size="size" :variant="variant" :label="label" :icon="icon" :trailing-icon="trailingIcon" :layout="layout">
        <template v-if="$slots['leading']" #leading><slot name="leading" v-bind="state" /></template>
        <slot v-bind="state" />
        <template v-if="$slots['trailing']" #trailing><slot name="trailing" v-bind="state" /></template>
      </UIButton>
    </ToggleButton>
  </FormValue>
</template>
