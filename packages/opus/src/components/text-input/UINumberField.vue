<script setup lang="ts">
import { NumberField, type NumberFieldExpose, type NumberFieldProps } from '@sectile/vue/number-field'
import { computed, ref, useId, useTemplateRef } from 'vue'
import { defineComponentHandlers } from '../../component-handlers'
import UIClearButton from '../clear/UIClearButton.vue'
import type { ClearableProps } from '../clear/clearable'
import { clearMessages } from '../clear/clear.messages'
import type { ControlEdgeProps, ControlEdgeSlots } from '../shared/control-edge'
import { definedProps, innerAttrs, useInputState } from '../shared/control.attributes'
import { useMessages } from '../shared/opus.messages'
import { fieldFrameRecipe, type ControlSize, type FieldVariant } from '../shared/control.style'
import UIControlEdge from '../shared/UIControlEdge.vue'
import { useNumberFormat, type NumberFormat } from './number-format'
import { provideNumberIssues } from './text-field.composition'

defineOptions({ inheritAttrs: false, __sectileFormLabelMode: 'for' })

type Evaluate = NonNullable<NonNullable<NumberFieldProps['policies']>['evaluator']>['evaluate']
const {
  unit, icon, trailingIcon, size, variant, clearable, clearLabel, disabled = undefined, readonly = undefined, required = undefined,
  min, max, evaluate, format, ...fieldProps
} = defineProps<Omit<NumberFieldProps, 'policies'> & ClearableProps & ControlEdgeProps & {
  unit?: string; size?: ControlSize; variant?: FieldVariant; placeholder?: string; min?: string; max?: string; evaluate?: Evaluate; format?: NumberFormat
}>()
defineSlots<ControlEdgeSlots>()
const numberFormat = useNumberFormat(() => format)
const policies = computed(() => definedProps({ min, max, evaluator: evaluate ? { evaluate } : undefined, format: numberFormat.value }))
const clearText = useMessages('clear', clearMessages)
const emit = defineEmits<{ 'update:modelValue': [value: string | null] }>()

const control = useTemplateRef<InstanceType<typeof NumberField>>('control')
const pointerFocus = ref(false)
const unitId = useId()
const unavailable = { status: 'rejected', reason: 'unavailable' } as const
const state = useInputState({ get disabled() { return disabled }, get readonly() { return readonly } })
const canClear = computed(() => {
  // Until the field has its input, it holds the value that it got.
  const text = control.value?.getText() ?? (fieldProps.modelValue === undefined ? fieldProps.defaultValue : fieldProps.modelValue) ?? ''
  return clearable && text !== '' && state.editable.value
})
provideNumberIssues()

defineExpose<NumberFieldExpose>({
  getText: () => control.value?.getText() ?? null,
  commitValue: async (value) => control.value?.commitValue(value) ?? unavailable,
  clear: async () => control.value?.clear() ?? unavailable,
  stepBy: async (delta) => control.value?.stepBy(delta) ?? unavailable,
})

function inputBindings(attrs: Record<string, unknown>) {
  const { 'aria-describedby': describedBy, ...inputAttrs } = innerAttrs(attrs)
  return {
    ...inputAttrs,
    ...definedProps({
      ...fieldProps,
      disabled,
      readonly,
      required,
      policies: policies.value,
      'aria-describedby': [describedBy, unit && unitId].filter(Boolean).join(' ') || undefined,
    }),
  }
}

function focusInput() {
  const input = control.value?.$el
  if (input instanceof HTMLInputElement) input.focus()
}

const clearHandlers = defineComponentHandlers(UIClearButton, {
  async click() {
    if (!canClear.value) return
    const result = await control.value?.clear()
    if (result?.status === 'accepted') focusInput()
  },
})
</script>

<template>
  <span
    class="opus-number-control"
    v-bind="{ ...state.attrs.value, ...fieldFrameRecipe({ size, appearance: variant }).root }"
    :class="$attrs.class"
    :style="$attrs.style"
    :data-pointer-focus="pointerFocus || undefined"
    @pointerdown="pointerFocus = true"
    @pointercancel="pointerFocus = false"
    @focusout="pointerFocus = false"
    @click.self="focusInput"
  >
    <UIControlEdge v-if="icon || $slots['leading']" side="start" :icon="icon"><slot name="leading" /></UIControlEdge>
    <NumberField
      ref="control"
      v-bind="inputBindings($attrs)"
      @update:model-value="emit('update:modelValue', $event)"
    />
    <UIControlEdge v-if="clearable" side="end">
      <UIClearButton :visible="canClear" :label="clearLabel ?? clearText.quantity" v-bind="clearHandlers" />
    </UIControlEdge>
    <span v-if="unit" :id="unitId" class="opus-numeric-unit">{{ unit }}</span>
    <UIControlEdge v-if="trailingIcon || $slots['trailing']" side="end" :icon="trailingIcon"><slot name="trailing" /></UIControlEdge>
  </span>
</template>
