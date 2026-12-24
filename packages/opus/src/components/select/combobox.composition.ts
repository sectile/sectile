import { SelectedIcon } from '../shared/icons'
import { provideFormControlReset } from '@sectile/vue/form-boundary'
import {
  ComboboxContent, ComboboxEditor, ComboboxEmpty, ComboboxInput, ComboboxItem, ComboboxResults, ComboboxRoot, requestOpenChange,
  type ComboboxItemSlotProps, type ComboboxResultsSlotProps, type ComboboxRootExpose, type ComboboxRootProps, type ComboboxRootSlotProps,
  type PopupOpenChangeRequestDetails,
} from '@sectile/vue/combobox'
import { HostPortal } from '@sectile/vue/host-provider'
import { computed, defineComponent, h, shallowRef, type Component, type PropType, type SlotsType, type VNodeChild } from 'vue'
import { createSearchMatch } from '../../utils/search-text'
import { useFieldClear } from '../clear/clearable'
import { withClearableControl } from '../clear/clearable.composition'
import { provideRequiredMessage } from '../form/required-message'
import { definedProps } from '../shared/control.attributes'
import { useControlValue } from '../shared/control-model'
import { controlRecipe, controlSizeProp, type ControlSize } from '../shared/control.style'
import { useMessages } from '../shared/opus.messages'
import UIItemIcon from '../shared/UIItemIcon.vue'
import { withAnimatedOverlayPart } from '../overlay/overlay-part.motion'
import type { SelectionOption } from '../selection/selection-options'
import { selectMessages } from './select.messages'

const SearchInput = withClearableControl(ComboboxInput, 'input')
const CustomEditor = withClearableControl(ComboboxEditor, 'input')
const Suggestions = withAnimatedOverlayPart(ComboboxContent)

type Instance = InstanceType<typeof ComboboxRoot>
type ComboboxOption = Pick<SelectionOption, 'value' | 'label' | 'icon'>
type ComboboxMatches = boolean | NonNullable<NonNullable<ComboboxRootProps['policies']>['matches']>
type DefaultProps = { id?: string; name?: string; form?: string; required?: boolean; placeholder?: string; emptyLabel?: string; size?: ControlSize; matches?: ComboboxMatches; portal?: boolean }
type ComboboxSlots = { editor?(state: { size: ControlSize }): VNodeChild }
type ComboboxWithDefaults = new () => Omit<Instance, '$props' | '$slots'> & {
  $props: Omit<Instance['$props'], 'items' | 'asChild'>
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
    size: { type: controlSizeProp, default: 'md' },
    modelValue: String as PropType<ComboboxRootProps['modelValue']>,
    policies: Object as PropType<ComboboxRootProps['policies']>,
    open: { type: Boolean, default: undefined },
    defaultOpen: Boolean,
    inline: Boolean,
    portal: { type: Boolean, default: true },
  },
  emits: { 'update:open': (_open: boolean) => true, openChangeRequest: (_details: PopupOpenChangeRequestDetails) => true },
  slots: Object as SlotsType<ComboboxSlots>,
  setup(props, { attrs, emit, expose, slots }) {
    const rootRef = shallowRef<ComboboxRootExpose | null>(null)
    expose({ requestClose: (reason) => { rootRef.value?.requestClose(reason) } } satisfies ComboboxRootExpose)
    const askToOpen = (details: PopupOpenChangeRequestDetails) => emit('openChangeRequest', details)
    const messages = useMessages('select', selectMessages)
    const optionsByValue = computed(() => new Map(props.options.map(option => [option.value, option])))
    const items = computed(() => props.options.map(({ value, label }) => ({ id: value, label })))
    const popup = useControlValue(() => props.open, props.defaultOpen, value => emit('update:open', value))
    const clear = useFieldClear()
    provideRequiredMessage(formMessages => formMessages.requiredChoice)
    provideFormControlReset(() => {
      clear?.reset?.()
      popup.reset()
    })
    const searchMatch = createSearchMatch()
    const policies = computed(() => {
      if (props.matches === false) return props.policies
      const matches = typeof props.matches === 'function' ? props.matches : searchMatch
      return {
        ...props.policies,
        matches(label: string, query: string, id: string) {
          const selectedLabel = slots.editor || props.modelValue == null ? undefined : optionsByValue.value.get(props.modelValue)?.label
          return matches(label, query === selectedLabel ? '' : query, id)
        },
      }
    })
    return () => {
      const root: Component = ComboboxRoot
      const input = definedProps({
        id: props.id, name: props.name, form: props.form, required: props.required, placeholder: props.placeholder,
      })
      const sizeAttrs = controlRecipe({ size: props.size }).root
      // The root's highlight event reaches the author unchanged.
      return h(root, {
        ...attrs,
        ref: rootRef,
        modelValue: props.modelValue,
        policies: policies.value,
        open: popup.value.value,
        'onUpdate:open': popup.set,
        onOpenChangeRequest: askToOpen,
        asChild: false,
        inline: props.inline,
        items: items.value,
      }, {
        default: (state: ComboboxRootSlotProps) => {
          const editorAttrs = {
            ...sizeAttrs,
            onClick(event: MouseEvent) {
              if (event.defaultPrevented || state.disabled || state.open) return
              const trigger = event.currentTarget instanceof HTMLElement ? event.currentTarget : undefined
              if (requestOpenChange(askToOpen, true, { inputMethod: event.detail > 0 ? 'pointer' : 'keyboard', event, trigger })) popup.set(true)
            },
          }
          return [
            slots.editor ? h(CustomEditor, editorAttrs, () => slots.editor?.({ size: props.size }))
              : h(SearchInput, { ...input, ...editorAttrs, placeholder: props.placeholder ?? messages.value.searchPlaceholder }),
            // An inline list is part of the content around it.
            h(HostPortal, props.portal && !props.inline ? null : { disabled: true }, () => h(Suggestions, null, () => [
              h(ComboboxResults, null, {
                default: ({ items }: ComboboxResultsSlotProps) => items.map(({ id, label }) => {
                  const icon = optionsByValue.value.get(id)?.icon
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
