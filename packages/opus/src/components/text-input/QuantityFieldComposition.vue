<script setup lang="ts">
import type { DecimalRounding } from '@sectile/core/units'
import { provideFormBoundary } from '@sectile/vue/form-boundary'
import {
  createStandardQuantityPolicies,
  QuantityFieldInput,
  QuantityFieldRoot,
  type QuantityFieldRootProps,
  type QuantityFieldRootSlotProps,
  type StandardQuantityUnitSystem,
} from '@sectile/vue/quantity-field'
import { computed, defineComponent, h, type Component } from 'vue'
import { useFieldClear } from '../clear/clearable'
import UIFieldClear from '../clear/UIFieldClear.vue'
import type { ControlEdgeProps, ControlEdgeSlots } from '../shared/control-edge'
import { definedProps, splitSpokenAttrs } from '../shared/control.attributes'
import { fieldFrameRecipe, type ControlSize, type FieldVariant } from '../shared/control.style'
import { useMessages } from '../shared/opus.messages'
import UIControlEdge from '../shared/UIControlEdge.vue'
import UISelect from '../select/UISelect.vue'
import { useNumberFormat, type NumberFormat } from './number-format'
import { provideNumberIssues } from './text-field.composition'
import { textInputMessages } from './text-input.messages'

defineOptions({ inheritAttrs: false })

type QuantityPolicies = QuantityFieldRootProps['policies']

const props = withDefaults(defineProps<Omit<QuantityFieldRootProps, 'policies' | 'disabled' | 'readonly'> & ControlEdgeProps & {
  disabled?: boolean | undefined
  readonly?: boolean | undefined
  unit: string
  unitSystem?: StandardQuantityUnitSystem
  unitRegistry?: QuantityPolicies['registry']
  unitProfile?: QuantityPolicies['unitSystem']
  evaluate?: NonNullable<QuantityPolicies['evaluator']>['evaluate']
  precision?: number
  rounding?: DecimalRounding
  min?: string
  max?: string
  format?: NumberFormat
  id?: string
  name?: string
  form?: string
  required?: boolean | undefined
  placeholder?: string
  size?: ControlSize
  variant?: FieldVariant
  displayUnits?: readonly string[]
}>(), { disabled: undefined, readonly: undefined, required: undefined })

const emit = defineEmits<{
  'update:modelValue': [value: QuantityFieldRootSlotProps['value']]
  'update:displayUnit': [unit: string]
  'commit': [details: { value: QuantityFieldRootSlotProps['value']; expression: string; displayUnit: string }]
}>()
const slots = defineSlots<ControlEdgeSlots & {
  default?(state: QuantityFieldRootSlotProps): unknown
  unit?(state: { unit: string; symbol: string }): unknown
}>()

const messages = useMessages('textInput', textInputMessages)
const clearable = useFieldClear()?.enabled
const usesDefaultContent = computed(() => !slots.default && !props.asChild)
const numberFormat = useNumberFormat(() => props.format)
const policies = computed<QuantityPolicies>(() => {
  const base = props.unitRegistry
    ? { registry: props.unitRegistry, canonicalUnit: props.unit }
    : createStandardQuantityPolicies(props.unit, props.unitSystem)
  return {
    ...base,
    ...definedProps({
      unitSystem: props.unitProfile, evaluator: props.evaluate ? { evaluate: props.evaluate } : undefined, precision: props.precision,
      rounding: props.rounding, min: props.min, max: props.max, format: numberFormat.value,
    }),
  }
})

provideNumberIssues()

/** The units to choose from, together with the one that shows. */
function unitOptions(shown: string) {
  const { canonicalUnit, registry } = policies.value
  return [...new Set([...(props.displayUnits ?? []), shown])].flatMap((id) => {
    const entry = registry.get(id)
    return entry && registry.compatible(canonicalUnit, id) ? [{ value: id, label: entry.symbol }] : []
  })
}

const DisplayUnitSelect = defineComponent({
  inheritAttrs: false,
  props: { unit: { type: String, required: true } },
  setup(select, { attrs }) {
    provideFormBoundary()
    const options = computed(() => unitOptions(select.unit))
    return () => h(UISelect as Component, { ...attrs, modelValue: select.unit, options: options.value })
  },
})

function unitSymbol(unit: string) {
  return policies.value.registry.get(unit)?.symbol ?? unit
}
</script>

<template>
  <QuantityFieldRoot
    v-bind="{ ...(usesDefaultContent ? splitSpokenAttrs($attrs).rest : $attrs), ...definedProps({
      disabled, readonly,
      ...(!usesDefaultContent ? { id, name, form, required, placeholder } : {}),
    }), ...definedProps({ as, modelValue, defaultValue, displayUnit, defaultDisplayUnit, label }) }"
    v-slot="state"
    :as-child="asChild"
    :policies="policies"
    @update:model-value="emit('update:modelValue', $event)"
    @update:display-unit="emit('update:displayUnit', $event)"
    @commit="emit('commit', $event)"
  >
    <slot v-bind="state">
      <div v-if="!asChild" class="opus-quantity-control" v-bind="fieldFrameRecipe({ size, appearance: variant }).root">
        <UIControlEdge v-if="icon || $slots['leading']" side="start" :icon="icon"><slot name="leading" /></UIControlEdge>
        <QuantityFieldInput
          v-bind="{ ...splitSpokenAttrs($attrs).spoken, ...definedProps({ id, name, form, required, placeholder: placeholder ?? messages.quantityPlaceholder }) }"
        />
        <UIControlEdge v-if="clearable" side="end"><UIFieldClear /></UIControlEdge>
        <DisplayUnitSelect
          v-if="displayUnits?.length && unitOptions(state.displayUnit).length > 1"
          :unit="state.displayUnit"
          :size="size"
          :aria-label="messages.displayUnit(label ?? ($attrs['aria-label'] as string | undefined))"
          :disabled="state.disabled"
          @update:model-value="state.setDisplayUnit($event)"
        />
        <slot v-else name="unit" :unit="state.displayUnit" :symbol="unitSymbol(state.displayUnit)">
          <span class="opus-numeric-unit">{{ unitSymbol(state.displayUnit) }}</span>
        </slot>
        <UIControlEdge v-if="trailingIcon || $slots['trailing']" side="end" :icon="trailingIcon"><slot name="trailing" /></UIControlEdge>
      </div>
    </slot>
  </QuantityFieldRoot>
</template>
