<script setup lang="ts" generic="Option extends SelectOption = SelectOption">
import { provideFormControlReset } from '@sectile/vue/form-boundary'
import { HostPortal } from '@sectile/vue/host-provider'
import { SelectRoot, type PopupOpenChangeRequestDetails, type SelectRootExpose, type SelectRootProps } from '@sectile/vue/select'
import { computed, mergeProps, provide, ref, shallowRef, useId, watch, type AriaAttributes } from 'vue'
import { defineComponentHandlers } from '../../component-handlers'
import { provideClearable, type ClearableProps } from '../clear/clearable'
import { provideRequiredMessage } from '../form/required-message'
import type { ControlEdgeProps, ControlEdgeSlots } from '../shared/control-edge'
import { useControlValue } from '../shared/control-model'
import { definedProps, innerAttrs, useInputState } from '../shared/control.attributes'
import type { ControlSize } from '../shared/control.style'
import { useMessages } from '../shared/opus.messages'
import { provideOverlaySheet } from '../overlay/overlay-sheet'
import { useSelectionOptions } from '../selection/selection-options'
import UISelectContent from './UISelectContent.vue'
import UISelectTrigger from './UISelectTrigger.vue'
import { selectKey, type SelectOption } from './select.context'
import { selectMessages } from './select.messages'

defineOptions({ inheritAttrs: false })

type SelectPosition = Pick<SelectRootProps,
  'side' | 'align' | 'sideOffset' | 'collisionPadding' | 'collisionBoundary' | 'strategy' | 'tracking' | 'whenAnchorHidden'
>

const props = withDefaults(defineProps<Pick<SelectRootProps,
  'modelValue' | 'defaultValue' | 'highlightedValue' | 'defaultHighlightedValue' | 'defaultOpen' |
  'formOptions' | 'renderedItems' | 'textValue' | 'typeahead' | 'unmountOnExit' | 'name' | 'form'
> & SelectPosition & ClearableProps & ControlEdgeProps & {
  open?: boolean | undefined
  disabled?: boolean | undefined
  readonly?: boolean | undefined
  required?: boolean | undefined
  avoidCollisions?: boolean | undefined
  flip?: boolean | undefined
  shift?: boolean | undefined
  closeOnEscape?: boolean | undefined
  closeOnInteractOutside?: boolean | undefined
  closeOnFocusLeave?: boolean | undefined
  id?: string
  label?: string
  ariaLabel?: string
  ariaLabelledby?: string
  ariaDescribedby?: string
  ariaInvalid?: AriaAttributes['aria-invalid']
  ariaErrormessage?: string
  options: readonly Option[]
  size?: ControlSize | undefined
  variant?: 'outline' | 'soft'
  contentWidth?: 'fit' | 'trigger'
  portal?: boolean
  /** Presents the options as a sheet at the bottom of a narrow screen. The app provider sets that width. */
  sheet?: boolean | undefined
  placeholder?: string
  position?: boolean
  eligible?: (id: string) => boolean
  boundary?: 'stop' | 'wrap'
  maxScan?: number
}>(), {
  open: undefined, disabled: undefined, readonly: undefined, required: undefined, position: true, portal: true, sheet: undefined,
  // Vue turns an absent prop of this type into false, which would hide what the field says about the value.
  ariaInvalid: undefined,
  avoidCollisions: undefined, flip: undefined, shift: undefined,
  closeOnEscape: true, closeOnInteractOutside: true, closeOnFocusLeave: true,
})

const emit = defineEmits<{
  'update:modelValue': [value: string | null]
  'update:open': [open: boolean]
  'openChangeRequest': [details: PopupOpenChangeRequestDetails]
  'afterClose': []
  'update:highlightedValue': [value: string | null]
}>()
defineSlots<ControlEdgeSlots & {
  value?(state: { value: string | null; option: Option | undefined }): unknown
  'option-leading'?(state: { option: Option; selected: boolean; disabled: boolean }): unknown
}>()

const uid = useId()
const messages = useMessages('select', selectMessages)
const policies = computed(() => definedProps({ eligible: props.eligible, boundary: props.boundary, maxScan: props.maxScan }))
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

provideRequiredMessage(formMessages => formMessages.requiredChoice)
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

const rootHandlers = defineComponentHandlers(SelectRoot, {
  'update:open': updateOpen, openChangeRequest: details => emit('openChangeRequest', details), afterClose: () => emit('afterClose'),
})

const overlaySheet = provideOverlaySheet({ wanted: () => props.sheet, open: () => menuOpen.value })

const root = shallowRef<SelectRootExpose | null>(null)
defineExpose<SelectRootExpose>({ requestClose: (reason) => { root.value?.requestClose(reason) } })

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
    whenAnchorHidden, strategy, tracking, position } = props
  return definedProps({ side, align, sideOffset, collisionPadding, collisionBoundary,
    avoidCollisions, flip, shift, whenAnchorHidden, strategy, tracking, position })
})

provide(selectKey, {
  uid,
  triggerID: computed(() => props.id),
  aria: computed(() => definedProps({
    label: props.ariaLabel ?? props.label,
    labelledby: props.ariaLabelledby,
    describedby: props.ariaDescribedby,
    invalid: props.ariaInvalid,
    errorMessage: props.ariaErrormessage,
  })),
  options: computed(() => props.options),
  textValue,
  size: computed(() => props.size),
  placeholder: computed(() => props.placeholder ?? messages.value.placeholder),
  readonly: isReadonly,
})
</script>

<template>
  <div class="opus-select" :class="$attrs.class" :style="$attrs.style">
    <SelectRoot
      ref="root"
      v-slot="state"
      v-bind="mergeProps({
        ...positioning,
        ...definedProps({ disabled: options.length === 0 ? true : disabled, readonly, name, form, required: isRequired && editable }),
        ...definedProps({ label: ariaLabel ?? label, defaultValue, highlightedValue, defaultHighlightedValue, formOptions, typeahead }),
        ...rootHandlers,
      }, overlaySheet.bindings())"
      :items="values"
      :disabled-items="disabledValues"
      :text-value="textValue"
      :model-value="selection.value.value"
      :open="menuOpen"
      :rendered-items="renderedItems"
      :unmount-on-exit="unmountOnExit"
      :close-on-escape="closeOnEscape"
      :close-on-interact-outside="closeOnInteractOutside"
      :close-on-focus-leave="closeOnFocusLeave"
      :policies="policies"
      @update:model-value="selection.set"
      @update:highlighted-value="emit('update:highlightedValue', $event)"
    >
      <UISelectTrigger v-bind="innerAttrs($attrs)" :variant="variant" :icon="icon" :trailing-icon="trailingIcon">
        <template v-if="$slots['leading']" #leading><slot name="leading" /></template>
        <template v-if="$slots['value']" #value="state">
          <slot name="value" :value="state.value" :option="(state.option as Option | undefined)" />
        </template>
        <template v-if="$slots['trailing']" #trailing><slot name="trailing" /></template>
      </UISelectTrigger>
      <HostPortal :disabled="!portal">
        <UISelectContent :width="contentWidth" :sheet="state.sheet">
          <template v-if="$slots['option-leading']" #option-leading="state">
            <slot name="option-leading" :option="(state.option as Option)" :selected="state.selected" :disabled="state.disabled" />
          </template>
        </UISelectContent>
      </HostPortal>
    </SelectRoot>
  </div>
</template>
