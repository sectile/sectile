import { SelectedIcon } from '../shared/icons'
import {
  ComboboxContent, ComboboxEditor, ComboboxEmpty, ComboboxInput, ComboboxItem, ComboboxResults, ComboboxRoot, requestOpenChange,
  type ComboboxItemSlotProps, type ComboboxResultsSlotProps, type ComboboxRootExpose, type ComboboxRootProps, type ComboboxRootSlotProps,
  type PopupOpenChangeRequestDetails,
} from '@sectile/vue/combobox'
import { HostPortal } from '@sectile/vue/host-provider'
import { computed, defineComponent, h, shallowRef, type Component, type PropType, type SlotsType, type VNodeChild } from 'vue'
import { createSearchMatch } from '../../utils/search-text'
import { provideClearable, type ClearableProps } from '../clear/clearable'
import { provideRequiredMessage } from '../form/required-message'
import { controlEdgeIconProp, controlEdgeSlots, type ControlEdgeProps, type ControlEdgeSlots } from '../shared/control-edge'
import { controlFlag, definedProps, splitSpokenAttrs } from '../shared/control.attributes'
import { useControlValue } from '../shared/control-model'
import { controlRecipe, controlSizeProp, fieldFrameRecipe, fieldVariantProp, type ControlSize, type FieldVariant } from '../shared/control.style'
import { useMessages } from '../shared/opus.messages'
import UIControlEdges from '../clear/UIControlEdges.vue'
import UIItemIcon from '../shared/UIItemIcon.vue'
import { withAnimatedOverlayPart } from '../overlay/overlay-part.motion'
import { useSelectionOptions, type SelectionOption } from '../selection/selection-options'
import { selectMessages } from './select.messages'

const Suggestions = withAnimatedOverlayPart(ComboboxContent)

type Instance = InstanceType<typeof ComboboxRoot>
type ComboboxOption = Pick<SelectionOption, 'value' | 'label' | 'icon' | 'disabled'>
type ComboboxMatches = boolean | NonNullable<NonNullable<ComboboxRootProps['policies']>['matches']>
type DefaultProps = ClearableProps & ControlEdgeProps & { id?: string; name?: string; form?: string; required?: boolean; placeholder?: string; emptyLabel?: string; size?: ControlSize; variant?: FieldVariant; matches?: ComboboxMatches; portal?: boolean }
type ComboboxSlots = ControlEdgeSlots & { editor?(state: { size: ControlSize; variant: FieldVariant }): VNodeChild }
type ComboboxWithDefaults = new () => Omit<Instance, '$props' | '$slots'> & {
  $props: Omit<Instance['$props'], 'items' | 'disabledItems' | 'asChild'>
    & DefaultProps & { options: readonly ComboboxOption[] }
  $slots: ComboboxSlots
}

export const ComboboxComposition = defineComponent({
  inheritAttrs: false,
  props: {
    options: { type: Array as PropType<readonly ComboboxOption[]>, required: true },
    id: String, name: String, form: String, required: { type: Boolean, default: undefined },
    placeholder: String, emptyLabel: String,
    matches: { type: [Boolean, Function] as PropType<ComboboxMatches>, default: true },
    size: controlSizeProp,
    variant: fieldVariantProp,
    modelValue: String as PropType<ComboboxRootProps['modelValue']>,
    defaultValue: String as PropType<ComboboxRootProps['defaultValue']>,
    inputValue: String,
    defaultInputValue: String,
    clearable: Boolean,
    clearLabel: String,
    policies: Object as PropType<ComboboxRootProps['policies']>,
    open: { type: Boolean, default: undefined },
    defaultOpen: Boolean,
    inline: Boolean,
    portal: { type: Boolean, default: true },
    icon: controlEdgeIconProp,
    trailingIcon: controlEdgeIconProp,
  },
  emits: {
    'update:modelValue': (_value: string | null) => true, 'update:inputValue': (_value: string) => true,
    'update:open': (_open: boolean) => true, openChangeRequest: (_details: PopupOpenChangeRequestDetails) => true,
  },
  slots: Object as SlotsType<ComboboxSlots>,
  setup(props, { attrs, emit, expose, slots }) {
    const rootRef = shallowRef<ComboboxRootExpose | null>(null)
    const clear = () => rootRef.value?.clear() ?? false
    expose({ requestClose: (reason) => { rootRef.value?.requestClose(reason) }, clear } satisfies ComboboxRootExpose)
    const askToOpen = (details: PopupOpenChangeRequestDetails) => emit('openChangeRequest', details)
    const messages = useMessages('select', selectMessages)
    const icons = computed(() => new Map(props.options.map(({ value, icon }) => [value, icon])))
    const items = computed(() => props.options.map(({ value, label }) => ({ id: value, label })))
    const { disabledValues } = useSelectionOptions(() => props.options)
    const selection = useControlValue(() => props.modelValue, props.defaultValue ?? null, value => emit('update:modelValue', value))
    const popup = useControlValue(() => props.open, props.defaultOpen, value => emit('update:open', value))

    const initialText = props.defaultInputValue ?? ''
    /** The text as the control told it last. */
    const text = shallowRef(initialText)
    // A text without an owner names the value by itself, also once the option of that value arrives.
    let ownsText = props.inputValue !== undefined
    const textBindings = () => {
      const given = props.inputValue
      // An owner that only repeats what it hears takes nothing over. One that writes a text of its own starts to hold it.
      if (given !== undefined && given !== text.value) ownsText = true
      return { key: ownsText ? 'owned-text' : 'own-text', inputValue: ownsText ? given ?? text.value : undefined, defaultInputValue: props.defaultInputValue }
    }
    const hearText = (value: string) => {
      text.value = value
      emit('update:inputValue', value)
    }

    provideRequiredMessage(formMessages => formMessages.requiredChoice)
    provideClearable({
      enabled: () => props.clearable,
      label: () => props.clearLabel,
      disabled: () => controlFlag(attrs['disabled']),
      readonly: () => controlFlag(attrs['readonly']),
      hasValue: () => selection.value.value !== null || (props.inputValue ?? text.value) !== '',
      clear,
      reset() {
        selection.reset()
        popup.reset()
        text.value = initialText
      },
    })
    const searchMatch = createSearchMatch()
    const policies = computed(() => props.matches === false ? props.policies
      : { ...props.policies, matches: typeof props.matches === 'function' ? props.matches : searchMatch })
    return () => {
      const root: Component = ComboboxRoot
      const input = definedProps({
        id: props.id, name: props.name, form: props.form, required: props.required, placeholder: props.placeholder,
      })
      const sizeAttrs = controlRecipe({ size: props.size }).root
      const { spoken, rest } = splitSpokenAttrs(attrs)
      // The highlight model reaches the root unchanged.
      return h(root, {
        ...rest,
        ...textBindings(),
        ref: rootRef,
        modelValue: selection.value.value,
        'onUpdate:modelValue': selection.set,
        'onUpdate:inputValue': hearText,
        policies: policies.value,
        open: popup.value.value,
        'onUpdate:open': popup.set,
        onOpenChangeRequest: askToOpen,
        asChild: false,
        inline: props.inline,
        items: items.value,
        disabledItems: disabledValues.value,
      }, {
        default: (state: ComboboxRootSlotProps) => {
          const editorAttrs = {
            ...spoken,
            ...sizeAttrs,
            onClick(event: MouseEvent) {
              if (event.defaultPrevented || state.disabled || state.open) return
              const trigger = event.currentTarget instanceof HTMLElement ? event.currentTarget : undefined
              if (requestOpenChange(askToOpen, true, { inputMethod: event.detail > 0 ? 'pointer' : 'keyboard', event, trigger })) popup.set(true)
            },
          }
          return [
            h(UIControlEdges, { size: props.size, icon: props.icon, trailingIcon: props.trailingIcon }, {
              ...controlEdgeSlots(slots),
              default: () => slots.editor ? h(ComboboxEditor, editorAttrs, () => slots.editor?.({ size: props.size ?? 'md', variant: props.variant ?? 'outline' }))
                : h(ComboboxInput, { ...input, ...editorAttrs, ...fieldFrameRecipe({ size: props.size, appearance: props.variant }).root, placeholder: props.placeholder ?? messages.value.searchPlaceholder }),
            }),
            // An inline list is part of the content around it.
            h(HostPortal, props.portal && !props.inline ? null : { disabled: true }, () => h(Suggestions, sizeAttrs, () => [
              h(ComboboxResults, null, {
                default: ({ items }: ComboboxResultsSlotProps) => items.map(({ id, label }) => {
                  const icon = icons.value.get(id)
                  return h(ComboboxItem, { key: id, value: id }, {
                    default: ({ selected }: ComboboxItemSlotProps) => [
                      icon && h(UIItemIcon, { icon }), label,
                      h('span', { class: 'opus-inset-icon opus-option-indicator', 'aria-hidden': 'true' },
                        selected ? [h(SelectedIcon)] : []),
                    ],
                  })
                }),
              }),
              h(ComboboxEmpty, null, () => props.emptyLabel ?? messages.value.empty),
            ])),
          ]
        },
      })
    }
  },
}) as unknown as ComboboxWithDefaults
