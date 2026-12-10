<script setup lang="ts">
import { provideFormControlReset } from '@sectile/vue/form-boundary'
import { SelectPortal, SelectRoot, type SelectRootProps } from '@sectile/vue/select'
import { computed, provide, ref, useId, watch, type AriaAttributes } from 'vue'
import { defineComponentHandlers } from '../../component-handlers'
import type { TransitionHandler } from '../../component-transitions'
import { provideClearable, type ClearableProps } from '../clear/clearable'
import { useControlValue } from '../shared/control-model'
import { definedControlAttrs, useInputState } from '../shared/control.attributes'
import type { ControlSize } from '../shared/control.style'
import { createHighlightTransition, useSelectionOptions, type HighlightTransitions } from '../selection/selection-options'
import UISelectContent from './UISelectContent.vue'
import UISelectTrigger from './UISelectTrigger.vue'
import { selectKey, type SelectOption } from './select.context'

defineOptions({ inheritAttrs: false })

type SelectPosition = Pick<SelectRootProps,
  'side' | 'align' | 'sideOffset' | 'collisionPadding' | 'collisionBoundary' | 'strategy' | 'tracking'
>

const props = withDefaults(defineProps<Pick<SelectRootProps,
  'modelValue' | 'defaultValue' | 'defaultOpen' |
  'formOptions' | 'renderedItems' | 'textValue' | 'typeaheadTimeoutMs' | 'unmountOnExit' | 'name' | 'form'
> & SelectPosition & ClearableProps & {
  open?: boolean | undefined
  disabled?: boolean | undefined
  readonly?: boolean | undefined
  required?: boolean | undefined
  avoidCollisions?: boolean | undefined
  flip?: boolean | undefined
  shift?: boolean | undefined
  hideWhenDetached?: boolean | undefined
  id?: string
  label?: string
  ariaLabel?: string
  ariaLabelledby?: string
  ariaDescribedby?: string
  ariaInvalid?: AriaAttributes['aria-invalid']
  ariaErrormessage?: string
  options: readonly SelectOption[]
  size?: ControlSize | undefined
  variant?: 'outline' | 'soft'
  contentWidth?: 'fit' | 'trigger'
  portal?: boolean | string | HTMLElement
  placeholder?: string
  position?: boolean
  eligible?: (id: string) => boolean
  boundary?: 'stop' | 'wrap'
  maxScan?: number
  transition?: TransitionHandler<HighlightTransitions>
}>(), {
  size: 'md', placeholder: '선택', open: undefined, disabled: undefined, readonly: undefined, required: undefined, position: true,
  avoidCollisions: undefined, flip: undefined, shift: undefined, hideWhenDetached: undefined,
})

const emit = defineEmits<{
  'update:modelValue': [value: string | null]
  'update:open': [open: boolean]
}>()
const highlightTransition = createHighlightTransition(() => props.transition)
defineSlots<{
  value?(state: { value: string | null; option: SelectOption | undefined }): unknown
  'option-leading'?(state: { option: SelectOption }): unknown
}>()

const uid = useId()
const policies = computed(() => definedControlAttrs({ eligible: props.eligible, boundary: props.boundary, maxScan: props.maxScan }))
const { readonly: isReadonly, editable, required: isRequired } = useInputState({
  get disabled() { return props.options.length ? props.disabled : true },
  get readonly() { return props.readonly },
  get required() { return props.required },
})
const initialOpen = Boolean(props.defaultOpen)
const localOpen = ref(editable.value && initialOpen)
const menuOpen = computed(() => editable.value && (props.open ?? localOpen.value))
const selection = useControlValue(
  () => props.modelValue,
  props.defaultValue ?? null,
  value => emit('update:modelValue', value),
)

provideFormControlReset(() => {
  selection.reset()
  if (props.open === undefined) localOpen.value = editable.value && initialOpen
})
watch(editable, (available) => {
  if (!available) localOpen.value = false
})

function updateOpen(open: boolean) {
  if (!editable.value && open) return
  if (props.open === undefined) localOpen.value = open
  emit('update:open', open)
}

const rootHandlers = defineComponentHandlers(SelectRoot, { 'update:open': updateOpen })

provideClearable({
  enabled: () => props.clearable,
  label: () => props.clearLabel,
  disabled: () => props.options.length ? props.disabled : true,
  readonly: () => isReadonly.value,
  hasValue: () => selection.value.value !== null,
  clear() {
    selection.set(null)
    if (menuOpen.value) updateOpen(false)
  },
})

const { values, disabledValues } = useSelectionOptions(() => props.options)
const textValue = computed(() => {
  if (props.textValue) return props.textValue
  const labels = new Map(props.options.map(({ value, label }) => [value, label]))
  return (value: string) => labels.get(value) ?? value
})
const positioning = computed(() => {
  const { side, align, sideOffset, collisionPadding, collisionBoundary, avoidCollisions, flip, shift,
    hideWhenDetached, strategy, tracking, position } = props
  return definedControlAttrs({ side, align, sideOffset: sideOffset ?? 6, collisionPadding, collisionBoundary,
    avoidCollisions, flip, shift, hideWhenDetached, strategy: strategy ?? 'fixed', tracking, position })
})

provide(selectKey, {
  uid,
  triggerId: computed(() => props.id),
  aria: computed(() => definedControlAttrs({
    label: props.ariaLabel ?? props.label,
    labelledby: props.ariaLabelledby,
    describedby: props.ariaDescribedby,
    invalid: props.ariaInvalid,
    errorMessage: props.ariaErrormessage,
  })),
  options: computed(() => props.options),
  textValue,
  size: computed(() => props.size),
  placeholder: computed(() => props.placeholder),
  readonly: isReadonly,
})
</script>

<template>
  <div class="ui-select">
    <SelectRoot
      v-bind="{
        ...positioning,
        ...definedControlAttrs({ disabled: options.length === 0 ? true : disabled, readonly, name, form, required: isRequired && editable }),
        ...definedControlAttrs({ label: ariaLabel ?? label, defaultValue, formOptions, typeaheadTimeoutMs }),
        ...rootHandlers,
      }"
      :items="values"
      :disabled-items="disabledValues"
      :text-value="textValue"
      :model-value="selection.value.value"
      :open="menuOpen"
      :rendered-items="renderedItems"
      :unmount-on-exit="unmountOnExit"
      :policies="policies"
      @update:model-value="selection.set"
      @highlight="highlightTransition.change"
      v-slot="{ highlightedValue }"
    >
      <UISelectTrigger v-bind="$attrs" :variant="variant"
        @vue:before-mount="highlightTransition.remember(highlightedValue)"
        @vue:before-update="highlightTransition.remember(highlightedValue)">
        <template v-if="$slots['value']" #value="state">
          <slot name="value" v-bind="state" />
        </template>
      </UISelectTrigger>
      <SelectPortal :disabled="!portal" v-bind="typeof portal === 'boolean' || portal === undefined ? {} : { to: portal }">
        <UISelectContent :width="contentWidth">
          <template v-if="$slots['option-leading']" #option-leading="state">
            <slot name="option-leading" v-bind="state" />
          </template>
        </UISelectContent>
      </SelectPortal>
    </SelectRoot>
  </div>
</template>

<style scoped>
.ui-select {
  display: inline-grid;
  gap: var(--ui-space-sm);
  min-inline-size: 0;
  max-inline-size: 100%;
}
</style>
