<script setup lang="ts">
import { provideFormBoundary, provideFormControlReset } from '@sectile/vue/form-boundary'
import {
  createStandardQuantityPolicies,
  QuantityFieldInput,
  QuantityFieldRoot,
  type QuantityFieldRootProps,
  type QuantityFieldRootSlotProps,
  type StandardQuantityUnitSystem,
} from '@sectile/vue/quantity-field'
import { computed, defineComponent, h, shallowRef, type Component } from 'vue'
import UIFieldClear from '../clear/UIFieldClear.vue'
import { useFieldClear } from '../clear/clearable'
import { definedProps } from '../shared/control.attributes'
import { controlRecipe, type ControlSize } from '../shared/control.style'
import { useMessages } from '../shared/opus.messages'
import UISelect from '../select/UISelect.vue'
import { useNumberFormat, type NumberFormat } from './number-format'
import { provideNumberIssues } from './text-field.composition'
import { textInputMessages } from './text-input.messages'

defineOptions({ inheritAttrs: false })

type QuantityPolicies = QuantityFieldRootProps['policies']

const props = withDefaults(defineProps<Omit<QuantityFieldRootProps, 'policies' | 'disabled' | 'readonly'> & {
  disabled?: boolean | undefined
  readonly?: boolean | undefined
  unit: string
  unitSystem?: StandardQuantityUnitSystem
  unitRegistry?: QuantityPolicies['registry']
  unitProfile?: QuantityPolicies['unitSystem']
  evaluate?: NonNullable<QuantityPolicies['evaluator']>['evaluate']
  precision?: number
  rounding?: QuantityPolicies['rounding']
  min?: string
  max?: string
  format?: NumberFormat
  id?: string
  name?: string
  form?: string
  required?: boolean | undefined
  placeholder?: string
  size?: ControlSize
  displayUnits?: readonly string[]
}>(), { disabled: undefined, readonly: undefined, required: undefined })

const emit = defineEmits<{
  'update:modelValue': [value: QuantityFieldRootSlotProps['value']]
  'update:displayUnit': [unit: string]
  'commit': [details: { value: QuantityFieldRootSlotProps['value']; expression: string; displayUnit: string }]
}>()
const slots = defineSlots<{
  default?(state: QuantityFieldRootSlotProps): unknown
  unit?(state: { unit: string; symbol: string }): unknown
}>()

const messages = useMessages('textInput', textInputMessages)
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
const selectedDisplayUnit = shallowRef<string>()
const resolvedDisplayUnit = computed(() => {
  const { canonicalUnit, registry, unitSystem } = policies.value
  if (props.displayUnit !== undefined) return props.displayUnit
  const selected = selectedDisplayUnit.value
  if (selected !== undefined && registry.compatible(canonicalUnit, selected)) return selected
  return props.defaultDisplayUnit ?? unitSystem?.getDefaultUnit(canonicalUnit) ?? canonicalUnit
})
const unitOptions = computed(() => [...new Set([...(props.displayUnits ?? []), resolvedDisplayUnit.value])].flatMap((id) => {
  const { canonicalUnit, registry } = policies.value
  const entry = registry.get(id)
  return entry && registry.compatible(canonicalUnit, id)
    ? [{ value: id, label: entry.symbol }]
    : []
}))

provideNumberIssues()
const clear = useFieldClear()
if (usesDefaultContent.value) {
  provideFormControlReset(() => {
    clear?.reset?.()
    selectedDisplayUnit.value = undefined
  })
}

const DisplayUnitSelect = defineComponent({
  inheritAttrs: false,
  setup(_, { attrs }) {
    provideFormBoundary()
    return () => h(UISelect as Component, attrs)
  },
}) as unknown as typeof UISelect

function updateUnit(value: string | null) {
  if (value === null) return
  if (props.displayUnit === undefined) selectedDisplayUnit.value = value
  emit('update:displayUnit', value)
}

function unitSymbol(unit: string) {
  return policies.value.registry.get(unit)?.symbol ?? unit
}
</script>

<template>
  <QuantityFieldRoot
    v-bind="{ ...$attrs, ...definedProps({
      disabled, readonly,
      ...(!usesDefaultContent ? { id, name, form, required, placeholder } : {}),
    }), ...definedProps({
      as, modelValue, defaultValue, label,
      displayUnit: usesDefaultContent ? resolvedDisplayUnit : displayUnit, defaultDisplayUnit,
    }) }"
    v-slot="state"
    :as-child="asChild"
    :policies="policies"
    @update:model-value="emit('update:modelValue', $event)"
    @update:display-unit="updateUnit"
    @commit="emit('commit', $event)"
  >
    <slot v-bind="state">
      <div v-if="!asChild" class="opus-quantity-control" v-bind="size && controlRecipe({ size }).root">
        <QuantityFieldInput v-bind="definedProps({ id, name, form, required, placeholder: placeholder ?? messages.quantityPlaceholder })" />
        <DisplayUnitSelect
          v-if="displayUnits?.length && unitOptions.length > 1"
          :options="unitOptions"
          :model-value="state.displayUnit"
          :size="size"
          :aria-label="messages.displayUnit(label)"
          :readonly="state.readonly"
          :disabled="state.disabled"
          @update:model-value="updateUnit"
        />
        <slot v-else name="unit" :unit="state.displayUnit" :symbol="unitSymbol(state.displayUnit)">
          <span class="opus-numeric-unit">{{ unitSymbol(state.displayUnit) }}</span>
        </slot>
        <UIFieldClear />
      </div>
    </slot>
  </QuantityFieldRoot>
</template>
