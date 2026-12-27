<script setup lang="ts">
import type { FormControlPreparation } from '@sectile/vue/form'
import { Primitive } from '@sectile/vue/primitive'
import { computed, mergeProps, shallowRef } from 'vue'
import { definedProps } from '../shared/control.attributes'
import { useFormControl, type FormControlFlags } from './form-control'

defineOptions({ inheritAttrs: false })
const props = withDefaults(defineProps<{
  disabled?: boolean | undefined
  readonly?: boolean | undefined
  required?: boolean | undefined
  getValue?: () => unknown
  reset?: () => void
  prepareSubmission?: FormControlPreparation
}>(), { disabled: undefined, readonly: undefined, required: undefined })
defineSlots<{ default(flags: FormControlFlags): unknown }>()

const element = shallowRef<HTMLInputElement | HTMLTextAreaElement | null>(null)
function setElement(value: unknown) {
  element.value = value instanceof HTMLInputElement || value instanceof HTMLTextAreaElement ? value : null
}

const { flags, controlProps } = useFormControl({
  element,
  semanticControl: element,
  focusTarget: element,
  validationTarget: element,
  labelMode: 'for',
  capabilities: { id: true, name: true, form: true, describedBy: true, invalid: true, disabled: true, readonly: true, required: true },
  getValue: () => props.getValue ? props.getValue() : element.value?.value,
  reset: () => props.reset?.(),
  prepareSubmission: () => props.prepareSubmission?.(),
}, props)

const bindings = computed(() => definedProps({
  ...controlProps.value,
  disabled: props.disabled ?? controlProps.value['disabled'],
  readonly: props.readonly ?? controlProps.value['readonly'],
  required: props.required ?? controlProps.value['required'],
}))
</script>

<template>
  <Primitive as-child :element-ref="setElement" v-bind="mergeProps($attrs, bindings)">
    <slot v-bind="flags" />
  </Primitive>
</template>
