<script setup lang="ts">
import { NumberField, type NumberFieldExpose, type NumberFieldProps } from '@sectile/vue/number-field'
import { provideFormControlReset } from '@sectile/vue/form-boundary'
import { computed, nextTick, ref, useId, useTemplateRef, watch } from 'vue'
import { defineComponentHandlers } from '../../component-handlers'
import UIClearButton from '../clear/UIClearButton.vue'
import type { ClearableProps } from '../clear/clearable'
import { clearMessages } from '../clear/clear.messages'
import { definedProps, useInputState } from '../shared/control.attributes'
import { useMessages } from '../shared/opus.messages'
import { controlRecipe, type ControlSize } from '../shared/control.style'
import { useNumberFormat, type NumberFormat } from './number-format'
import { provideNumberIssues } from './text-field.composition'

defineOptions({ inheritAttrs: false, __sectileFormLabelMode: 'for' })

type Evaluate = NonNullable<NonNullable<NumberFieldProps['policies']>['evaluator']>['evaluate']
const { unit, size, clearable, clearLabel, disabled = undefined, readonly = undefined, required = undefined, min, max, evaluate, format, ...fieldProps } =
  defineProps<Omit<NumberFieldProps, 'policies'> & ClearableProps & {
    unit?: string; size?: ControlSize; placeholder?: string; min?: string; max?: string; evaluate?: Evaluate; format?: NumberFormat
  }>()
const numberFormat = useNumberFormat(() => format)
const policies = computed(() => definedProps({ min, max, evaluator: evaluate ? { evaluate } : undefined, format: numberFormat.value }))
const clearText = useMessages('clear', clearMessages)
const emit = defineEmits<{ 'update:modelValue': [value: string | null] }>()

const control = useTemplateRef<InstanceType<typeof NumberField>>('control')
const pointerFocus = ref(false)
const unitId = useId()
const unavailable = { status: 'rejected', reason: 'unavailable' } as const
const state = useInputState({ get disabled() { return disabled }, get readonly() { return readonly } })
const initialText = fieldProps.defaultValue ?? ''
const text = ref(fieldProps.modelValue === undefined ? initialText : fieldProps.modelValue ?? '')
const canClear = computed(() => clearable && text.value !== '' && state.editable.value)
watch(() => fieldProps.modelValue, value => {
  if (value !== undefined) text.value = value ?? ''
})
provideNumberIssues()
provideFormControlReset(() => { text.value = fieldProps.modelValue === undefined ? initialText : fieldProps.modelValue ?? '' })

defineExpose<NumberFieldExpose>({
  getText: () => control.value?.getText() ?? null,
  commitValue: async (value) => control.value?.commitValue(value) ?? unavailable,
  clear: async () => control.value?.clear() ?? unavailable,
  stepBy: async (delta) => control.value?.stepBy(delta) ?? unavailable,
})

function inputBindings(attrs: Record<string, unknown>) {
  const { class: _class, style: _style, 'aria-describedby': describedBy, ...inputAttrs } = attrs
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

function syncText(event: Event) {
  if (event.target instanceof HTMLInputElement) text.value = event.target.value
}

function updateValue(value: string | null) {
  text.value = value ?? ''
  emit('update:modelValue', value)
}

const clearHandlers = defineComponentHandlers(UIClearButton, {
  async click() {
    if (!canClear.value) return
    const result = await control.value?.clear()
    if (result?.status !== 'accepted') return
    await nextTick()
    text.value = control.value?.getText() ?? ''
    focusInput()
  },
})
</script>

<template>
  <span
    class="opus-number-control"
    v-bind="{ ...state.attrs.value, ...(size && controlRecipe({ size }).root) }"
    :class="$attrs.class"
    :style="$attrs.style"
    :data-pointer-focus="pointerFocus || undefined"
    @pointerdown="pointerFocus = true"
    @pointercancel="pointerFocus = false"
    @focusout="pointerFocus = false"
    @click.self="focusInput"
  >
    <NumberField
      ref="control"
      v-bind="inputBindings($attrs)"
      @update:model-value="updateValue"
      @input="syncText"
      @change="syncText"
    />
    <span v-if="unit" :id="unitId" class="opus-numeric-unit">{{ unit }}</span>
    <UIClearButton v-if="clearable" :visible="canClear" :label="clearLabel ?? clearText.quantity" v-bind="clearHandlers" />
  </span>
</template>
