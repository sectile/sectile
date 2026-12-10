<script setup lang="ts">
import { provideFormBoundary, provideFormControlReset } from "@sectile/vue/form-boundary";
import {
  createStandardQuantityPolicies,
  QuantityFieldInput,
  QuantityFieldRoot,
  type QuantityFieldRootProps,
  type QuantityFieldRootSlotProps,
  type StandardQuantityUnitSystem,
} from "@sectile/vue/quantity-field";
import { computed, defineComponent, h, shallowRef, type Component } from "vue";
import { omitComponentListeners } from "../../component.events";
import UIFieldClear from "../clear/UIFieldClear.vue";
import { useFieldClear } from "../clear/clearable";
import { definedControlAttrs } from "../shared/control.attributes";
import { controlRecipe, type ControlSize } from "../shared/control.style";
import UISelect from "../select/UISelect.vue";

defineOptions({ inheritAttrs: false });

type QuantityPolicies = QuantityFieldRootProps["policies"];

const props = withDefaults(defineProps<Omit<QuantityFieldRootProps, "policies"> & {
  unit: string;
  unitSystem?: StandardQuantityUnitSystem;
  unitRegistry?: QuantityPolicies["registry"];
  unitProfile?: QuantityPolicies["unitSystem"];
  evaluate?: NonNullable<QuantityPolicies["evaluator"]>["evaluate"];
  precision?: number;
  rounding?: QuantityPolicies["rounding"];
  min?: string;
  max?: string;
  id?: string;
  name?: string;
  form?: string;
  required?: boolean;
  placeholder?: string;
  size?: ControlSize;
  displayUnits?: readonly string[];
}>(), { disabled: undefined, readonly: undefined, required: undefined });

const emit = defineEmits<{
  "update:modelValue": [value: QuantityFieldRootSlotProps["value"]];
  "update:displayUnit": [unit: string];
  "commit": [context: { readonly value: QuantityFieldRootSlotProps["value"];
    readonly detail: { readonly displayUnit: string; readonly expression: string } }];
}>();
const slots = defineSlots<{
  default?(state: QuantityFieldRootSlotProps): unknown;
  unit?(state: { unit: string; symbol: string }): unknown;
}>();

const usesDefaultContent = computed(() => !slots.default && !props.asChild);
const policies = computed<QuantityPolicies>(() => {
  const base = props.unitRegistry
    ? { registry: props.unitRegistry, canonicalUnit: props.unit }
    : createStandardQuantityPolicies(props.unit, props.unitSystem);
  return {
    ...base,
    ...definedControlAttrs({
      unitSystem: props.unitProfile, evaluator: props.evaluate ? { evaluate: props.evaluate } : undefined, precision: props.precision,
      rounding: props.rounding, min: props.min, max: props.max,
    }),
  };
});
const selectedDisplayUnit = shallowRef<string>();
const resolvedDisplayUnit = computed(() => {
  const { canonicalUnit, registry, unitSystem } = policies.value;
  if (props.displayUnit !== undefined) return props.displayUnit;
  const selected = selectedDisplayUnit.value;
  if (selected !== undefined && registry.compatible(canonicalUnit, selected)) return selected;
  return props.defaultDisplayUnit ?? unitSystem?.getDefaultUnit(canonicalUnit) ?? canonicalUnit;
});
const unitOptions = computed(() => [...new Set([...(props.displayUnits ?? []), resolvedDisplayUnit.value])].flatMap((id) => {
  const { canonicalUnit, registry } = policies.value;
  const entry = registry.get(id);
  return entry && registry.compatible(canonicalUnit, id)
    ? [{ value: id, label: entry.symbol }]
    : [];
}));

const clear = useFieldClear();
if (usesDefaultContent.value) {
  provideFormControlReset(() => {
    clear?.reset?.();
    selectedDisplayUnit.value = undefined;
  });
}

const DisplayUnitSelect = defineComponent({
  inheritAttrs: false,
  setup(_, { attrs }) {
    provideFormBoundary();
    return () => h(UISelect as Component, attrs);
  },
}) as unknown as typeof UISelect;

function updateUnit(value: string | null) {
  if (value === null) return;
  if (props.displayUnit === undefined) selectedDisplayUnit.value = value;
  emit("update:displayUnit", value);
}

function unitSymbol(unit: string) {
  return policies.value.registry.get(unit)?.symbol ?? unit;
}
</script>

<template>
  <QuantityFieldRoot
    v-bind="{ ...omitComponentListeners($attrs, 'onCommit'), ...definedControlAttrs({
      disabled, readonly,
      ...(!usesDefaultContent ? { id, name, form, required, placeholder } : {}),
    }) }"
    v-slot="state"
    :as="as"
    :as-child="asChild"
    :model-value="modelValue"
    :default-value="defaultValue"
    :policies="policies"
    :label="label"
    :display-unit="usesDefaultContent ? resolvedDisplayUnit : displayUnit"
    :default-display-unit="defaultDisplayUnit"
    @update:model-value="emit('update:modelValue', $event)"
    @update:display-unit="updateUnit"
    @commit="({ value, displayUnit, expression }) => emit('commit', { value, detail: { displayUnit, expression } })"
  >
    <slot v-bind="state">
      <div v-if="!asChild" class="ui-quantity-control" v-bind="size && controlRecipe({ size }).root">
        <QuantityFieldInput v-bind="definedControlAttrs({ id, name, form, required, placeholder: placeholder ?? '수량 입력' })" />
        <DisplayUnitSelect
          v-if="displayUnits?.length && unitOptions.length > 1"
          :options="unitOptions"
          :model-value="state.displayUnit"
          :size="size"
          :aria-label="label ? `${label} 표시 단위` : '표시 단위'"
          :readonly="state.readonly"
          :disabled="state.disabled"
          @update:model-value="updateUnit"
        />
        <slot v-else name="unit" :unit="state.displayUnit" :symbol="unitSymbol(state.displayUnit)">
          <span class="ui-numeric-unit">{{ unitSymbol(state.displayUnit) }}</span>
        </slot>
        <UIFieldClear />
      </div>
    </slot>
  </QuantityFieldRoot>
</template>
