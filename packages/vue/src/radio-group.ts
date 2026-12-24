import {
  computed, defineComponent, h, inject, mergeProps, nextTick, provide, shallowRef, watch,
  type ComputedRef, type PropType, type SlotsType, type VNodeChild,
} from 'vue'
import {
  getRadioGroupInputAttributes,
  getRadioGroupItemAttributes,
  getRadioGroupRootAttributes,
} from '@sectile/dom/radio-group'
import { createListboxControllerFromItems, type ListboxController } from '@sectile/dom/listbox'
import { Primitive, type PrimitiveAs } from './primitive.js'
import { visuallyHiddenInputStyle } from './input/native-input.js'
import { usePartContract, type PartContract } from './internal/part-contract.js'
import { provideFormControlOwner } from './form/control.js'
import { hiddenInputSubmissionCapabilities, useCompositeFormControl, useFormSubmissionProps, useFormControlFlags } from './form/control.js'
import { useHostDirection } from './host-provider.js'
import { captureCollectionSlot, projectActiveItem, reconcileCollectionState } from './internal/collection.js'
import { useControlledStateInvariant } from './internal/controlled-state.js'
import {
  conditionalPresenceProps,
  useConditionalPresence,
  type ConditionalPresenceProps,
} from './presence/conditional-presence.js'

export interface RadioGroupRootProps {
  readonly items: readonly string[]
  readonly modelValue?: string
  readonly defaultValue?: string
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
export interface RadioGroupRootSlotProps { readonly value: string; readonly highlightedValue: string | null; readonly disabled: boolean; readonly: boolean }
export interface RadioGroupItemProps { readonly value: string; readonly disabled?: boolean; readonly as?: PrimitiveAs; readonly asChild?: boolean }
export interface RadioGroupItemSlotProps { readonly value: string; readonly checked: boolean; readonly highlighted: boolean; readonly disabled: boolean }
export interface RadioGroupIndicatorProps extends ConditionalPresenceProps { readonly as?: PrimitiveAs; readonly asChild?: boolean }

interface RootContext {
  isSelected(id: string): boolean
  isHighlighted(id: string): boolean
  readonly disabled: ComputedRef<boolean>
  readonly disabledItems: ComputedRef<ReadonlySet<string>>
  readonly partContract: PartContract
  focus(value: string): void
  select(value: string, target: HTMLElement): void
}
interface ItemContext { readonly state: ComputedRef<RadioGroupItemSlotProps>; readonly partContract: PartContract }
const rootKey = Symbol('SectileRadioGroupRoot')
const itemKey = Symbol('SectileRadioGroupItem')

export const RadioGroupRoot = defineComponent({
  __sectileFormLabelMode: 'labelledby',
  name: 'SectileRadioGroupRoot',
  inheritAttrs: false,
  props: {
    items: { type: Array as PropType<readonly string[]>, required: true },
    modelValue: { type: String, default: undefined },
    defaultValue: { type: String, default: '' },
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
    'update:modelValue': (_value: string): boolean => true,
    highlight: (_value: string | null): boolean => true,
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
      focusTarget: () => (rootElement.value && findItem(rootElement.value, highlighted.value)) ?? rootElement.value,
      submissions: () => props.items.map((_, index) => ({
        element: () => inputElements[index] ?? null,
        capabilities: hiddenInputSubmissionCapabilities,
      })),
      reset: () => {
        if (controlled) return
        const reconciled = reconcileCollectionState(props.items, initialValue === '' ? [] : [initialValue],
          initialValue || null, props.disabledItems, 'single')
        controller.value = makeController(reconciled.selected[0] ?? '', reconciled.current)
        snapshot.value = controller.value.getSnapshot()
      },
    })
    provideFormControlOwner()
    const controlled = useControlledStateInvariant('RadioGroupRoot', 'modelValue', () => props.modelValue)
    const initialValue = controlled ? props.modelValue as string : props.defaultValue
    const makeController = (value: string, highlightedValue = value || null): ListboxController<string> => {
      const selected = value === '' ? [] : [value]
      const result = createListboxControllerFromItems({
        items: props.items,
        selectionMode: 'single',
        // A radio group has no Escape action; leave Escape to an enclosing popup.
        clearOnEscape: false,
        disabledItems: props.disabledItems,
        disabled: flags.value.disabled,
        readOnly: flags.value.readonly,
        orientation: props.orientation,
        direction: direction.value,
        policies: { selectionFollowsFocus: true },
        ...(controlled ? { value: selected } : { defaultValue: selected }),
        highlightedValue: highlightedValue ?? props.items.find((id) => !props.disabledItems.includes(id)) ?? null,
        onValueChange: ({ value: next }) => emit('update:modelValue', next[0] ?? ''),
        onHighlightedValueChange: ({ value: next }) => syncHighlight(next),
      })
      if (!result.ok) throw new TypeError(result.error.message)
      return result.value
    }
    const controller = shallowRef(makeController(controlled ? props.modelValue as string : props.defaultValue))
    const snapshot = shallowRef(controller.value.getSnapshot())
    const syncHighlight = (current: string | null): void => {
      const previous = controller.value.getSnapshot()
      if (previous.state.cursor.current === current) return
      const result = controller.value.syncControlledValues({
        ...(controlled ? { value: previous.state.selection.selected } : {}),
        highlightedValue: current,
      })
      if (!result.ok) throw new TypeError(result.error.message)
      snapshot.value = result.value
      emit('highlight', current)
    }
    const rebuild = (): void => {
      const requested = controlled ? props.modelValue as string : snapshot.value.state.selection.selected[0] ?? ''
      const reconciled = reconcileCollectionState(
        props.items,
        requested === '' ? [] : [requested],
        snapshot.value.state.cursor.current,
        props.disabledItems,
        'single',
      )
      const current = reconciled.selected[0] ?? ''
      controller.value = makeController(current, reconciled.current)
      snapshot.value = controller.value.getSnapshot()
      if (controlled && current !== requested) emit('update:modelValue', current)
    }
    watch(() => props.modelValue, (next) => {
      if (!controlled || next === undefined) return
      const result = controller.value.syncControlledValues({
        value: next === '' ? [] : [next], highlightedValue: controller.value.getSnapshot().state.cursor.current,
      })
      if (!result.ok) throw new TypeError(result.error.message)
      snapshot.value = result.value
    })
    watch([() => props.items, () => props.disabledItems, () => flags.value.disabled, () => flags.value.readonly, () => props.orientation, direction], rebuild)
    const value = computed(() => snapshot.value.state.selection.selected[0] ?? '')
    const highlighted = computed(() => snapshot.value.state.cursor.current)
    const disabled = computed(() => flags.value.disabled)
    const disabledItems = computed<ReadonlySet<string>>(() => new Set(props.disabledItems))
    const apply = (result: ReturnType<ListboxController<string>['handleEvent']>, root?: HTMLElement): boolean => {
      if (!result.ok) return false
      snapshot.value = controller.value.getSnapshot()
      if (root !== undefined) void nextTick(() => findItem(root, snapshot.value.state.cursor.current)?.focus())
      return true
    }
    const part = usePartContract('radio-group', 'root')
    provide<RootContext>(rootKey, {
      isSelected: projectActiveItem(() => value.value),
      isHighlighted: projectActiveItem(() => highlighted.value),
      disabled, disabledItems, partContract: part,
      focus: syncHighlight,
      select: (id, target) => apply(controller.value.handleEvent({ type: 'activate', id }), target.closest('[role="radiogroup"]') as HTMLElement | undefined),
    })
    const rootAttributes = computed(() => getRadioGroupRootAttributes({ orientation: props.orientation, direction: direction.value, disabled: flags.value.disabled, readOnly: flags.value.readonly }))
    const slotProps = captureCollectionSlot<RadioGroupRootSlotProps>(() => ({ value: value.value, highlightedValue: highlighted.value, disabled: flags.value.disabled, readonly: flags.value.readonly }))
    return (): VNodeChild => {
      const root = h(Primitive, mergeProps(attrs, rootAttributes.value as Record<string, unknown>, {
        'aria-label': attrs['aria-label'],
        as: props.as, asChild: props.asChild,
        elementRef: (element: unknown) => { rootElement.value = element as HTMLElement | null },
        'data-scope': part.scope,
        onKeydown: (event: KeyboardEvent) => {
          if (event.defaultPrevented) return
          const root = event.currentTarget as HTMLElement
          if (event.target !== root) {
            const item = (event.target as Element | null)?.closest?.('[data-radio-group-id]')
            if (item?.closest('[role="radiogroup"]') !== root) return
          }
          if (!apply(controller.value.handleKeyboardInput(event), root)) return
          event.preventDefault()
        },
      }, participation.controlProps.value), { default: () => slots['default']?.(slotProps.live) })
      if (!participation.participating && props.name === undefined && props.form === undefined && !props.required) return root
      return [root, ...props.items.map((id, index) => h('input', mergeProps(getRadioGroupInputAttributes({
        ...(props.name === undefined ? {} : { name: props.name }),
        ...(props.form === undefined ? {} : { form: props.form }),
        value: id,
        checked: value.value === id,
        required: props.required,
        disabled: submissionProps.value['disabled'] === true || props.disabledItems.includes(id),
      }) as Record<string, unknown>, submissionProps.value, {
        disabled: submissionProps.value['disabled'] === true || props.disabledItems.includes(id),
        ref: (element: unknown) => {
          inputElements[index] = element instanceof HTMLInputElement ? element : null
        },
        style: visuallyHiddenInputStyle,
      })))]
    }
  },
})

export type RadioGroupValueChangeHandler = (value: string) => void
export type RadioGroupHighlightHandler = (value: string | null) => void

export const RadioGroupItem = defineComponent({
  name: 'SectileRadioGroupItem',
  inheritAttrs: false,
  props: {
    value: { type: String, required: true },
    disabled: { type: Boolean, default: false },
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
      disabled: root.disabled.value || props.disabled || root.disabledItems.value.has(props.value),
    }))
    provide<ItemContext>(itemKey, { state, partContract: root.partContract })
    const attributes = computed(() => getRadioGroupItemAttributes({ id: props.value, checked: state.value.checked, highlighted: state.value.highlighted, disabled: state.value.disabled }))
    return (): VNodeChild => h(Primitive, mergeProps(attrs, attributes.value as Record<string, unknown>, {
      as: props.as, asChild: props.asChild,
      'data-scope': part.scope,
      onFocus: () => { if (!state.value.disabled) root.focus(props.value) },
      onClick: (event: MouseEvent) => {
        if (!event.defaultPrevented && !state.value.disabled) root.select(props.value, event.currentTarget as HTMLElement)
      },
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
function findItem(root: HTMLElement, id: string | null): HTMLElement | null {
  if (id === null) return null
  const token = getRadioGroupItemAttributes({ id, checked: false, highlighted: false })['data-radio-group-id']
  for (const item of root.querySelectorAll<HTMLElement>('[data-radio-group-id]')) {
    if (item.dataset['radioGroupId'] === token && item.closest('[role="radiogroup"]') === root) return item
  }
  return null
}
