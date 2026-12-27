import {
  computed, defineComponent, h, inject, mergeProps, provide, shallowRef,
  type ComputedRef, type PropType, type SlotsType, type VNodeChild,
} from 'vue'
import {
  createRadioGroupController,
  getRadioGroupInputAttributes,
  getRadioGroupItemAttributes,
  getRadioGroupRootAttributes,
} from '@sectile/dom/radio-group'
import type { RadioGroupEvent } from '@sectile/core/radio-group'
import { Primitive, type PrimitiveAs } from './primitive.js'
import { visuallyHiddenInputStyle } from './input/native-input.js'
import { usePartContract, type PartContract } from './internal/part-contract.js'
import { provideFormControlOwner } from './form/control.js'
import { hiddenInputSubmissionCapabilities, useCompositeFormControl, useFormSubmissionProps, useFormControlFlags } from './form/control.js'
import { useHostDirection } from './host-provider.js'
import { findRovingItem, useChoiceControl, useRovingChoice } from './internal/choice-control.js'
import { captureCollectionSlot, projectActiveItem } from './internal/collection.js'
import { useControlledStateInvariant } from './internal/controlled-state.js'
import { highlightEmits, highlightProps, useOwnedHighlight, type HighlightProps } from './internal/highlight.js'
import { selectionIDs, selectionValue } from './internal/selection-value.js'
import { withSubmission } from './internal/template-scope.js'
import {
  conditionalPresenceProps,
  useConditionalPresence,
  type ConditionalPresenceProps,
} from './presence/conditional-presence.js'

export interface RadioGroupRootProps extends HighlightProps {
  readonly items: readonly string[]
  /** The chosen item, or null while there is none. */
  readonly modelValue?: string | null
  readonly defaultValue?: string | null
  readonly disabledItems?: readonly string[]
  readonly disabled?: boolean
  readonly?: boolean
  readonly orientation?: 'horizontal' | 'vertical'
  readonly name?: string
  readonly form?: string
  readonly required?: boolean
  readonly as?: PrimitiveAs
  readonly asChild?: boolean
}
export interface RadioGroupRootSlotProps { readonly value: string | null; readonly highlightedValue: string | null; readonly disabled: boolean; readonly: boolean }
/** An item is disabled through `disabledItems` of the root, which the arrow keys follow as well. */
export interface RadioGroupItemProps { readonly value: string; readonly disabled?: never; readonly as?: PrimitiveAs; readonly asChild?: boolean }
export interface RadioGroupItemSlotProps { readonly value: string; readonly checked: boolean; readonly highlighted: boolean; readonly disabled: boolean }
export interface RadioGroupIndicatorProps extends ConditionalPresenceProps { readonly as?: PrimitiveAs; readonly asChild?: boolean }

interface RootContext {
  isSelected(id: string): boolean
  isHighlighted(id: string): boolean
  isTabStop(id: string): boolean
  readonly disabled: ComputedRef<boolean>
  readonly disabledItems: ComputedRef<ReadonlySet<string>>
  readonly partContract: PartContract
  enter(value: string): void
  press(value: string, event: MouseEvent): void
}
interface ItemContext { readonly state: ComputedRef<RadioGroupItemSlotProps>; readonly partContract: PartContract }
const rootKey = Symbol('SectileRadioGroupRoot')
const itemKey = Symbol('SectileRadioGroupItem')
const parts = Object.freeze({ item: 'data-radio-group-id', root: '[role="radiogroup"]' } as const)

export const RadioGroupRoot = defineComponent({
  __sectileFormLabelMode: 'labelledby',
  name: 'SectileRadioGroupRoot',
  inheritAttrs: false,
  props: {
    items: { type: Array as PropType<readonly string[]>, required: true },
    modelValue: { type: String as PropType<string | null>, default: undefined },
    defaultValue: { type: String as PropType<string | null>, default: null },
    ...highlightProps,
    disabledItems: { type: Array as PropType<readonly string[]>, default: () => [] },
    disabled: { type: Boolean, default: false },
    readonly: { type: Boolean, default: false },
    orientation: { type: String as PropType<'horizontal' | 'vertical'>, default: 'vertical' },
    name: { type: String, default: undefined },
    form: { type: String, default: undefined },
    required: { type: Boolean, default: false },
    as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'div' },
    asChild: { type: Boolean, default: false },
  },
  emits: {
    'update:modelValue': (_value: string | null): boolean => true,
    ...highlightEmits,
  },
  slots: Object as SlotsType<{ default: (props: RadioGroupRootSlotProps) => VNodeChild }>,
  setup(props, { attrs, emit, slots }) {
    const flags = useFormControlFlags(props)
    const direction = useHostDirection()
    const rootElement = shallowRef<HTMLElement | null>(null)
    const inputElements: Array<HTMLInputElement | null> = []
    const submissionProps = useFormSubmissionProps({ element: () => null, capabilities: hiddenInputSubmissionCapabilities }, props)
    const participation = useCompositeFormControl({
      root: rootElement,
      // The group itself takes no focus; the item that Tab reaches stands for it.
      focusTarget: () => (rootElement.value && findRovingItem(rootElement.value, parts, roving.tabStop())) ?? rootElement.value,
      submissions: () => props.items.map((_, index) => ({
        element: () => inputElements[index] ?? null,
        capabilities: hiddenInputSubmissionCapabilities,
      })),
      reset: () => {
        control.reset()
        // The browser put back the radios as they were first rendered.
        props.items.forEach((id, index) => { const input = inputElements[index]; if (input) input.checked = value.value === id })
      },
    })
    provideFormControlOwner()
    useControlledStateInvariant('RadioGroupRoot', 'modelValue', () => props.modelValue)
    const control = useChoiceControl({
      root: rootElement,
      items: () => props.items,
      disabledItems: () => props.disabledItems,
      multiple: () => false,
      owned: () => props.modelValue === undefined ? undefined : selectionIDs(props.modelValue),
      initial: selectionIDs(props.defaultValue),
      configuration: [() => flags.value.disabled, () => flags.value.readonly, direction],
      highlight: useOwnedHighlight('RadioGroupRoot', props, (id) => { emit('update:highlightedValue', id) }),
      create: ({ controlled, items, disabledItems, selected, highlight }) => createRadioGroupController<string>({
        items, disabledItems,
        disabled: flags.value.disabled, readOnly: flags.value.readonly,
        direction: direction.value,
        ...(controlled ? { value: selected[0] ?? null } : { defaultValue: selected[0] ?? null }),
        ...highlight,
        onValueChange: (next) => { emit('update:modelValue', next) },
        onHighlightedValueChange: (next) => { emit('update:highlightedValue', next) },
      }),
      sync: (controller, selected, rest) => controller.syncControlledValues({ ...rest, ...(selected === undefined ? {} : { value: selected[0] ?? null }) }),
      propose: (selected) => { emit('update:modelValue', selectionValue(selected, 'single')) },
    })
    const roving = useRovingChoice<RadioGroupEvent<string>>({
      control, parts,
      press: (id) => ({ type: 'check', id }),
      enter: (id) => ({ type: 'focus', id }),
      leave: 'leave',
    })
    const value = computed(() => selectionValue(control.snapshot.value.state.selection.selected, 'single'))
    const highlighted = computed(() => control.snapshot.value.state.cursor.current)
    const part = usePartContract('radio-group', 'root')
    provide<RootContext>(rootKey, {
      isSelected: projectActiveItem(() => value.value),
      isHighlighted: projectActiveItem(() => highlighted.value), isTabStop: roving.isTabStop,
      disabled: computed(() => flags.value.disabled), disabledItems: control.disabledItems, partContract: part,
      enter: roving.enter, press: roving.press,
    })
    const rootAttributes = computed(() => getRadioGroupRootAttributes({ orientation: props.orientation, direction: direction.value, disabled: flags.value.disabled, readOnly: flags.value.readonly }))
    const slotProps = captureCollectionSlot<RadioGroupRootSlotProps>(() => ({ value: value.value, highlightedValue: highlighted.value, disabled: flags.value.disabled, readonly: flags.value.readonly }))
    return (): VNodeChild => {
      const root = h(Primitive, mergeProps(attrs, rootAttributes.value as Record<string, unknown>, {
        'aria-label': attrs['aria-label'],
        as: props.as, asChild: props.asChild,
        elementRef: (element: unknown) => { rootElement.value = element as HTMLElement | null },
        'data-scope': part.scope,
        ...roving.listeners,
      }, participation.controlProps.value), { default: () => slots['default']?.(slotProps.live) })
      if (!participation.participating && props.name === undefined && props.form === undefined && !props.required) return root
      return withSubmission(root, ...props.items.map((id, index) => {
        const checked = value.value === id
        return h('input', mergeProps(getRadioGroupInputAttributes({
          ...(props.name === undefined ? {} : { name: props.name }),
          ...(props.form === undefined ? {} : { form: props.form }),
          value: id,
          checked,
          required: props.required,
        }) as Record<string, unknown>, submissionProps.value, {
          // A disabled item cannot be chosen, but the form still sends one that is chosen.
          disabled: submissionProps.value['disabled'] === true || (!checked && control.disabledItems.value.has(id)),
          ref: (element: unknown) => {
            inputElements[index] = element instanceof HTMLInputElement ? element : null
          },
          style: visuallyHiddenInputStyle,
        }))
      }))
    }
  },
})

export type RadioGroupValueChangeHandler = (value: string | null) => void
export type RadioGroupHighlightedValueChangeHandler = (value: string | null) => void

export const RadioGroupItem = defineComponent({
  name: 'SectileRadioGroupItem',
  inheritAttrs: false,
  props: {
    value: { type: String, required: true },
    disabled: { type: null as unknown as PropType<never> },
    as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'button' },
    asChild: { type: Boolean, default: false },
  },
  slots: Object as SlotsType<{ default: (props: RadioGroupItemSlotProps) => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const root = useRoot('RadioGroupItem')
    const part = { scope: root.partContract.scope, part: root.partContract.parts['item'] ?? 'item' }
    const state = computed<RadioGroupItemSlotProps>(() => ({
      value: props.value,
      checked: root.isSelected(props.value),
      highlighted: root.isHighlighted(props.value),
      disabled: root.disabled.value || root.disabledItems.value.has(props.value),
    }))
    provide<ItemContext>(itemKey, { state, partContract: root.partContract })
    const attributes = computed(() => getRadioGroupItemAttributes({ id: props.value, checked: state.value.checked, highlighted: state.value.highlighted, tabStop: root.isTabStop(props.value), disabled: state.value.disabled }))
    return (): VNodeChild => h(Primitive, mergeProps(attrs, attributes.value as Record<string, unknown>, {
      as: props.as, asChild: props.asChild,
      'data-scope': part.scope,
      onFocus: () => { root.enter(props.value) },
      onClick: (event: MouseEvent) => { root.press(props.value, event) },
    }), { default: () => slots['default']?.(state.value) })
  },
})

export const RadioGroupIndicator = defineComponent({
  name: 'SectileRadioGroupIndicator',
  inheritAttrs: false,
  props: {
    ...conditionalPresenceProps,
    as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'span' },
    asChild: { type: Boolean, default: false },
  },
  slots: Object as SlotsType<{ default: (props: RadioGroupItemSlotProps) => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const item = inject<ItemContext>(itemKey)
    if (item === undefined) throw new TypeError('RadioGroupIndicator must be used inside RadioGroupItem.')
    const part = { scope: item.partContract.scope, part: item.partContract.parts['indicator'] ?? 'indicator' }
    const active = computed(() => item.state.value.checked)
    const forcePresent = computed(() => props.forcePresent)
    const presence = useConditionalPresence(active, forcePresent)
    return (): VNodeChild => h(Primitive, mergeProps(attrs, {
      as: props.as, asChild: props.asChild,
      elementRef: presence.register,
      hidden: presence.hidden.value,
      'aria-hidden': 'true',
      'data-scope': part.scope,
      'data-part': part.part,
      'data-state': item.state.value.checked ? 'checked' : 'unchecked',
    }), { default: () => slots['default']?.(item.state.value) })
  },
})

function useRoot(part: string): RootContext {
  const root = inject<RootContext>(rootKey)
  if (root === undefined) throw new TypeError(`${part} must be used inside RadioGroupRoot.`)
  return root
}
