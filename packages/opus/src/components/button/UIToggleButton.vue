<script setup lang="ts">
import { ToggleButton, type ToggleButtonProps, type ToggleButtonSlotProps } from '@sectile/vue/toggle-button'
import { interactionStyleAttributes } from '../../styles/interaction.state'
import { definedProps } from '../shared/control.attributes'
import UIButton, { type UIButtonProps } from './UIButton.vue'

// A pressed toggle button is command state, not data, so it takes no part in forms.
defineOptions({ inheritAttrs: false })
const props = withDefaults(defineProps<
  Omit<ToggleButtonProps, 'as' | 'asChild' | 'modelValue' | 'disabled' | 'readonly'> & {
    modelValue?: boolean | undefined
    disabled?: boolean | undefined
    readonly?: boolean | undefined
  } & Pick<UIButtonProps, 'size' | 'variant' | 'label' | 'icon' | 'trailingIcon' | 'layout' | 'block'>
>(), { modelValue: undefined, disabled: undefined, readonly: undefined })
const emit = defineEmits<{ 'update:modelValue': [pressed: boolean] }>()
defineSlots<{
  default?(state: ToggleButtonSlotProps): unknown
  leading?(state: ToggleButtonSlotProps): unknown
  trailing?(state: ToggleButtonSlotProps): unknown
}>()
</script>

<template>
  <ToggleButton
    v-bind="{ ...$attrs, ...definedProps({
      modelValue: props.modelValue, defaultValue: props.defaultValue, disabled: props.disabled, readonly: props.readonly,
    }) }"
    v-slot="state"
    as-child
    @update:model-value="emit('update:modelValue', $event)"
  >
    <UIButton v-bind="interactionStyleAttributes({ ...state, selected: state.pressed })"
      :size="size" :variant="variant" :label="label" :icon="icon" :trailing-icon="trailingIcon" :layout="layout" :block="block">
      <template v-if="$slots['leading']" #leading><slot name="leading" v-bind="state" /></template>
      <slot v-bind="state" />
      <template v-if="$slots['trailing']" #trailing><slot name="trailing" v-bind="state" /></template>
    </UIButton>
  </ToggleButton>
</template>
