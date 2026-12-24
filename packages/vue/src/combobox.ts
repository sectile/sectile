import {
  computed, defineComponent, h, inject, mergeProps, nextTick, onBeforeUnmount, provide,
  shallowRef, watch, type ComputedRef, type PropType, type ShallowRef, type SlotsType, type VNodeChild,
} from 'vue'
import {
  createCombobox, type ComboboxAnchorTo, type ComboboxConnection, type ComboboxItem as ComboboxItemDefinition, type ComboboxPolicies,
} from '@sectile/dom/combobox'
import { stableIDElementToken } from '@sectile/dom/identity'
import { createTextState, type TextState } from '@sectile/dom/text'
import { Primitive, type PrimitiveAs } from './primitive.js'
import { anchoredPopupProps } from './internal/position-options.js'
import { overlayTriggerAttributes, useOverlayContent, type OverlayContext, type OverlayRootEmit } from './overlay/overlay-root.js'
import { ownerTextState } from './input/native-text-state.js'
import { choicePopupEmits, type ChoicePopupOpenChangeRequestHandler, type ChoicePopupRootExpose, type ChoicePopupRootProps } from './overlay/popup-choice.js'
import { listPopupOperations, useEditableChoicePopup, type EditableChoicePopup } from './overlay/popup-editable.js'
import { useFormControlFlags, useNativeInputFormControl } from './form/control.js'
import { captureCollectionSlot, projectActiveItem, reconcileCollectionState } from './internal/collection.js'
import { useControlledStateInvariant } from './internal/controlled-state.js'
import {
  conditionalPresenceProps,
  useConditionalPresence,
  type ConditionalPresenceProps,
} from './presence/conditional-presence.js'
export type { LayerCloseReason, PopupOpenChangeRequestDetails } from '@sectile/dom/dialog'
/** For an owner of the open state that opens from input of its own, which asks like any other. */
export { requestOpenChange } from '@sectile/dom/dialog'

export interface ComboboxRootProps extends ChoicePopupRootProps {
  readonly items: readonly ComboboxItemDefinition<string>[]
  readonly modelValue?: string | null
  readonly defaultValue?: string | null
  readonly inputValue?: string
  readonly defaultInputValue?: string
  readonly disabled?: boolean
  readonly?: boolean
  readonly label?: string
  /** What the popup is placed against: the whole input or the text caret in it. Default `input`. */
  readonly anchorTo?: ComboboxAnchorTo
  /** True when the list is part of the surrounding content, which then owns Escape and any layer. */
  readonly inline?: boolean
  /** DOM option IDs; logical item values remain unchanged. */
  readonly itemID?: (id: string) => string
  /** Currently rendered IDs; undefined preserves complete-list publication. */
  readonly renderedItems?: readonly string[] | undefined
  readonly policies?: ComboboxPolicies<string>
  readonly as?: PrimitiveAs
  readonly asChild?: boolean
}
export interface ComboboxRootExpose extends ChoicePopupRootExpose {}
export type ComboboxOpenChangeRequestHandler = ChoicePopupOpenChangeRequestHandler
export interface ComboboxRootSlotProps { readonly value: string | null; readonly inputValue: string; readonly highlightedValue: string | null; readonly open: boolean; readonly disabled: boolean; readonly: boolean }
export interface ComboboxItemProps { readonly value: string; readonly disabled?: boolean; readonly as?: PrimitiveAs; readonly asChild?: boolean }
export interface ComboboxItemSlotProps { readonly value: string; readonly selected: boolean; readonly highlighted: boolean; readonly disabled: boolean }
export interface ComboboxResultsSlotProps extends ComboboxRootSlotProps {
  /** The items that match the input while the popup is open; while it is closed, the items it last showed open. */
  readonly items: readonly ComboboxItemDefinition<string>[]
  readonly active: boolean
}
export interface ComboboxPartProps { readonly as?: PrimitiveAs; readonly asChild?: boolean }
export interface ComboboxEmptyProps extends ComboboxPartProps, ConditionalPresenceProps {}

interface Context {
  readonly active: Readonly<ShallowRef<boolean>>
  readonly overlay: OverlayContext
  readonly state: ComputedRef<ComboboxRootSlotProps>
  readonly slot: ReturnType<typeof captureCollectionSlot<ComboboxRootSlotProps>>
  isSelected(id: string): boolean
  isHighlighted(id: string): boolean
  readonly matchingItems: ComputedRef<readonly ComboboxItemDefinition<string>[]>
  matchesItem(id: string): boolean
  hasMatches(): boolean
  registerInput(element?: HTMLInputElement | HTMLTextAreaElement, manageText?: boolean): void
  registerItem(element: HTMLElement, id: string, disabled: boolean): void
  setInputComposing(composing: boolean): void
  reset(): void
}
const key = Symbol('SectileComboboxRoot')
const partProps = { as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'span' }, asChild: { type: Boolean, default: false } }

const ComboboxRootImplementation = /* @__PURE__ */ defineComponent({
  name: 'SectileComboboxRoot', inheritAttrs: false,
  props: {
    items: { type: Array as PropType<readonly ComboboxItemDefinition<string>[]>, required: true },
    modelValue: { type: String as PropType<string | null>, default: undefined }, defaultValue: { type: String as PropType<string | null>, default: null },
    inputValue: { type: String, default: undefined }, defaultInputValue: { type: String, default: '' },
    disabled: { type: Boolean, default: false }, readonly: { type: Boolean, default: false }, label: { type: String, default: undefined },
    ...anchoredPopupProps,
    unmountOnExit: { type: Boolean, default: false },
    inline: { type: Boolean, default: false },
    anchorTo: { type: String as PropType<ComboboxAnchorTo>, default: 'input' },
    itemID: Function as PropType<(id: string) => string>,
    renderedItems: { type: Array as PropType<readonly string[] | undefined>, default: undefined },
    policies: { type: Object as PropType<ComboboxPolicies<string>>, default: undefined },
    as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'div' }, asChild: { type: Boolean, default: false },
  },
  emits: {
    'update:modelValue': (_value: string | null): boolean => true,
    'update:inputValue': (_value: string): boolean => true,
    ...choicePopupEmits,
    highlight: (_value: string | null): boolean => true,
    accept: (_value: string): boolean => true,
  },
  slots: Object as SlotsType<{ default: (props: ComboboxRootSlotProps) => VNodeChild }>,
  setup(props, { attrs, emit, expose, slots }) {
    const flags = useFormControlFlags(props)
    let input: HTMLInputElement | HTMLTextAreaElement | undefined
    let manageText = true
    const matchingText = shallowRef<TextState>()
    const localValue = shallowRef<string | null>(props.modelValue !== undefined ? props.modelValue : props.defaultValue)
    const localInput = shallowRef(props.inputValue ?? props.defaultInputValue)
    const initialValue = localValue.value, initialInput = localInput.value, initialOpen = props.defaultOpen
    const highlighted = shallowRef<string | null>(null)
    let proposedInputState: TextState | null = null
    /** The text a replaced connection leaves to the next one. */
    let carriedText: TextState | undefined
    const livePolicies = {} as ComboboxPolicies<string>
    Object.defineProperties(livePolicies, {
      matches: { get: () => props.policies?.matches },
      eligible: { get: () => props.policies?.eligible },
      boundary: { get: () => props.policies?.boundary },
    })
    const controlled = {
      value: useControlledStateInvariant('ComboboxRoot', 'modelValue', () => props.modelValue),
      input: useControlledStateInvariant('ComboboxRoot', 'inputValue', () => props.inputValue),
      open: useControlledStateInvariant('ComboboxRoot', 'open', () => props.open),
    }
    const popup: EditableChoicePopup<ComboboxConnection<string>> = useEditableChoicePopup<ComboboxConnection<string>>({
      ...listPopupOperations,
      scope: 'combobox', disabled: () => flags.value.disabled, inline: () => props.inline,
      retire: (connection) => {
        if (manageText && (proposedInputState ?? connection.getSnapshot().state.text).composition !== null) {
          connection.handleEvent({ type: 'text', event: { type: 'composition-commit' } })
        }
        carriedText = connection.getSnapshot().state.text
      },
      connect: (list) => {
        const previousText = carriedText
        carriedText = undefined
        if (input === undefined) return undefined
        const requestedValue = controlled.value ? props.modelValue as string | null : localValue.value
        const reconciled = reconcileCollectionState(
          props.items.map((item) => item.id), requestedValue === null ? [] : [requestedValue], highlighted.value,
          [], 'single', { preserveNullCurrent: true },
        )
        const value = reconciled.selected[0] ?? null
        localValue.value = value
        highlighted.value = reconciled.current
        if (controlled.value && requestedValue !== value) emit('update:modelValue', value)
        const connection = createCombobox({
          ...list, input, inline: popup.inline.value, anchorTo: props.anchorTo, items: props.items,
          manageText, isInputComposing: popup.editing, policies: livePolicies,
          ...(controlled.value ? { value } : { defaultValue: value }),
          defaultHighlightedValue: reconciled.current,
          // A proposal the owner has not answered yet is not lost with the connection that made it.
          ...(controlled.input ? { inputState: proposedInputState ?? acceptedInput(previousText) } : { defaultInputState: previousText ?? createTextState(localInput.value) }),
          ...(controlled.open ? { open: props.open as boolean } : { defaultOpen: open.value }),
          disabled: flags.value.disabled, readOnly: flags.value.readonly,
          getItemElementID: props.itemID ?? ((id) => `${popup.context.contentID}-${stableIDElementToken(id)}`),
          isItemRendered: id => renderedItems.value?.has(id) ?? true,
          onValueChange: ({ value }) => { localValue.value = value; emit('update:modelValue', value) },
          onInputStateChange: ({ value }) => {
            proposedInputState = value
            matchingText.value = value
            localInput.value = value.snapshot.text
            emit('update:inputValue', value.snapshot.text)
            if (!controlled.input || value.composition !== null) return
            const proposal = value
            void nextTick(() => {
              const current = popup.connection()
              if (current === undefined || proposedInputState !== proposal) return
              proposedInputState = null
              accept(current, { inputState: ownerTextState(props.inputValue as string, proposal, input) })
              publish(current)
            })
          },
          onOpenChangeRequest: popup.overlay.openChange.request,
          onOpenChange: (change) => { popup.overlay.openChange.change(change.value, change) },
          onHighlightedValueChange: ({ value }) => { highlighted.value = value; emit('highlight', value) },
          onAccept: (id) => emit('accept', id), onUpdate: popup.update,
        })
        connection.setInputAttributes(props.label ?? input.getAttribute('aria-label') ?? undefined)
        return connection
      },
      syncOpen: (connection, next) => synchronize(connection, { open: next }),
      publish: (connection) => { publish(connection) },
    }, props, emit as unknown as OverlayRootEmit)
    const { open } = popup.context
    expose({ requestClose: popup.requestClose } satisfies ComboboxRootExpose)
    /** The text a controlled input shows; the accepted state keeps its selection and composition. */
    const acceptedInput = (current: TextState | undefined): TextState => {
      const text = props.inputValue as string
      return current?.snapshot.text === text && proposedInputState?.snapshot.text !== text ? current
        : ownerTextState(text, proposedInputState ?? current, input)
    }
    const synchronize = (connection: ComboboxConnection<string>, values: { readonly open?: boolean; readonly inputState?: TextState }) => {
      const { selection, text, popupOpen } = connection.getSnapshot().state
      const requested = props.modelValue
      return connection.syncControlledValues({
        // Items that changed with the value reach the next connection, which then takes the value too.
        ...(controlled.value ? { value: requested == null || connection.labels.has(requested) ? requested ?? null : selection.selected[0] ?? null } : {}),
        ...(controlled.input ? { inputState: values.inputState ?? acceptedInput(text) } : {}),
        ...(controlled.open ? { open: values.open ?? popupOpen } : {}),
      })
    }
    const accept = (connection: ComboboxConnection<string>, values: { readonly open?: boolean; readonly inputState?: TextState }): void => {
      const result = synchronize(connection, values)
      if (!result.ok) throw new TypeError(result.error.message)
    }
    const state = computed<ComboboxRootSlotProps>(() => Object.freeze({
      value: props.modelValue !== undefined ? props.modelValue : localValue.value,
      inputValue: props.inputValue ?? localInput.value, highlightedValue: highlighted.value,
      open: open.value, disabled: flags.value.disabled, readonly: flags.value.readonly,
    }))
    const slot = captureCollectionSlot(() => state.value)
    const itemLabels = computed(() => new Map(props.items.map((item) => [item.id, item.label] as const)))
    const renderedItems = computed<ReadonlySet<string> | undefined>(() => {
      const ids = props.renderedItems
      if (ids === undefined) return undefined
      if (!Array.isArray(ids)) throw new TypeError('ComboboxRoot renderedItems requires an array of IDs')
      const rendered = new Set<string>()
      if (ids.length !== 0) {
        const domain = itemLabels.value
        for (const id of ids) if (domain.has(id)) rendered.add(id)
      }
      return rendered
    })
    const matchingQuery = computed(() => {
      const text = matchingText.value
      return text === undefined
        ? slot.value.inputValue
        : text.composition === null
          ? text.snapshot.text
          : text.composition.baseline.text
    })
    // The popup shows the live results while open and keeps what it last rendered open while it closes,
    // so an exit animation never shows results for the text an accepted item wrote into the input.
    // The record is taken after rendering: props update one at a time and the result slot reads them
    // synchronously, so the items can change while the open prop has not yet turned false.
    const liveView = computed(() => ({ labels: itemLabels.value, items: props.items, query: matchingQuery.value, matches: props.policies?.matches }))
    let shownView: typeof liveView.value | undefined
    watch(() => state.value.open ? liveView.value : undefined, (shown) => { if (shown !== undefined) shownView = shown }, { flush: 'post', immediate: true })
    const view = computed(() => state.value.open || shownView === undefined ? liveView.value : shownView)
    const matchesItem = (id: string): boolean => {
      const { labels, query, matches } = view.value
      const label = labels.get(id)
      if (label === undefined) return false
      return matches === undefined || matches(label, query, id)
    }
    const hasMatches = (): boolean => {
      for (const item of view.value.items) {
        if (matchesItem(item.id)) return true
      }
      return false
    }
    const matchingItems = computed<readonly ComboboxItemDefinition<string>[]>(() => view.value.matches === undefined
      ? view.value.items
      : Object.freeze(view.value.items.filter(item => matchesItem(item.id))))
    const publish = (connection: ComboboxConnection<string>): void => {
      const { text, selection, cursor } = connection.getSnapshot().state
      matchingText.value = text
      localValue.value = selection.selected[0] ?? null
      localInput.value = text.snapshot.text
      highlighted.value = cursor.current
      popup.element.value?.querySelectorAll<HTMLElement>('[data-sectile-combobox-id]').forEach((element) => {
        const id = element.dataset['sectileComboboxId']
        if (id !== undefined) connection.setItemAttributes(element, { id, disabled: element.dataset['disabled'] === 'true' })
      })
    }
    let unmounted = false
    onBeforeUnmount(() => { unmounted = true })
    provide<Context>(key, {
      reset: () => {
        queueMicrotask(() => {
          if (unmounted) return
          proposedInputState = null
          popup.reset(initialOpen, () => {
            localValue.value = controlled.value ? props.modelValue as string | null : initialValue
            localInput.value = controlled.input ? props.inputValue as string : initialInput
            highlighted.value = null; matchingText.value = undefined
          })
        })
      },
      state, slot, active: popup.context.active, overlay: popup.context,
      isSelected: projectActiveItem(() => state.value.value),
      isHighlighted: projectActiveItem(() => highlighted.value),
      matchesItem, hasMatches, matchingItems,
      registerInput: (element, ownsText = true) => {
        if (input === element && manageText === ownsText) return
        const replaced = input !== element
        input = element; manageText = ownsText
        if (replaced) popup.replaceInput()
        else popup.rebuild()
      },
      registerItem: (element, id, disabled) => popup.connection()?.setItemAttributes(element, { id, disabled }),
      setInputComposing: popup.setEditing,
    })
    watch(() => props.items, (items, previousItems) => {
      if (!sameComboboxItems(items, previousItems)) popup.rebuild()
    })
    watch([() => flags.value.disabled, () => flags.value.readonly, () => props.label, () => props.inline, () => props.anchorTo, () => props.itemID], popup.rebuild)
    watch(renderedItems, () => {
      const connection = popup.connection()
      if (connection?.getActive()) connection.setInputAttributes(props.label)
    }, { flush: 'post' })
    watch([() => props.modelValue, () => props.inputValue, () => props.open], () => {
      const connection = popup.connection()
      // The overlay root passes an open state on to an attached popup itself.
      if (connection !== undefined) accept(connection, popup.attached() || props.open === undefined ? {} : { open: props.open })
      proposedInputState = null
      if (connection !== undefined) publish(connection)
    })
    return (): VNodeChild => h(Primitive, mergeProps(attrs, {
      as: props.as, asChild: props.asChild, 'data-scope': 'combobox', 'data-part': 'root',
      'data-state': slot.value.open ? 'open' : 'closed', 'data-disabled': flags.value.disabled ? '' : undefined,
      'data-readonly': flags.value.readonly ? '' : undefined,
    }), { default: () => slots['default']?.(slot.live) })
  },
})

export const ComboboxRoot = ComboboxRootImplementation as typeof ComboboxRootImplementation & {
  new(): InstanceType<typeof ComboboxRootImplementation> & ComboboxRootExpose
}

export type ComboboxValueChangeHandler = (value: string | null) => void
export type ComboboxInputValueChangeHandler = (value: string) => void
export type ComboboxOpenChangeHandler = (value: boolean) => void
export type ComboboxHighlightHandler = (value: string | null) => void
export type ComboboxAcceptHandler = (value: string) => void

export const ComboboxResults = /* @__PURE__ */ defineComponent({
  name: 'SectileComboboxResults', inheritAttrs: false,
  slots: Object as SlotsType<{ default: (props: ComboboxResultsSlotProps) => VNodeChild }>,
  setup(_props, { slots }) {
    const root = useRoot('ComboboxResults')
    const results = captureCollectionSlot(() => ({ items: root.matchingItems.value, active: root.active.value }))
    return (): VNodeChild => slots['default']?.(root.slot.with(results.value))
  },
})

/** Adopt an existing native editor without owning its value, selection or Form registration. */
export const ComboboxEditor = /* @__PURE__ */ defineComponent({
  name: 'SectileComboboxEditor', inheritAttrs: false,
  slots: Object as SlotsType<{ default: () => VNodeChild }>,
  setup(_props, { attrs, slots }) {
    const root = useRoot('ComboboxEditor')
    const registerEditor = (node: unknown): void => {
      const element = node instanceof HTMLInputElement
        || typeof HTMLTextAreaElement !== 'undefined' && node instanceof HTMLTextAreaElement ? node : undefined
      root.registerInput(element, false)
    }
    return (): VNodeChild => h(Primitive, mergeProps(attrs, {
      asChild: true, elementRef: registerEditor, ...inputAttributes(root),
      onCompositionstart: () => { if (root.active.value) root.setInputComposing(true) },
      onCompositionend: () => { if (root.active.value) root.setInputComposing(false) },
      'data-scope': 'combobox', 'data-part': 'input',
    }), slots)
  },
})

export const ComboboxInput = /* @__PURE__ */ defineComponent({
  name: 'SectileComboboxInput', inheritAttrs: false,
  props: { name: { type: String, default: undefined }, form: { type: String, default: undefined }, required: { type: Boolean, default: false }, as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'input' }, asChild: { type: Boolean, default: false } },
  setup(props, { attrs }) {
    const root = useRoot('ComboboxInput')
    const input = shallowRef<HTMLInputElement | null>(null)
    const participation = useNativeInputFormControl(input, { reset: root.reset })
    const renderServerValue = typeof window === 'undefined'
    const registerInput = (node: unknown): void => {
      input.value = node instanceof HTMLInputElement ? node : null
      root.registerInput(input.value ?? undefined)
    }
    return (): VNodeChild => h(Primitive, mergeProps(attrs, {
      as: props.as, asChild: props.asChild, elementRef: registerInput,
      type: 'text', ...inputAttributes(root),
      ...(renderServerValue ? { value: root.state.value.inputValue } : {}),
      name: props.name, form: props.form, required: props.required,
      disabled: root.state.value.disabled, readonly: root.state.value.readonly,
      onCompositionstart: () => { if (root.active.value) root.setInputComposing(true) },
      onCompositionend: () => { if (root.active.value) root.setInputComposing(false) },
      'data-scope': 'combobox', 'data-part': 'input',
    }, participation.controlProps.value))
  },
})

export const ComboboxContent = /* @__PURE__ */ defineComponent({
  name: 'SectileComboboxContent', inheritAttrs: false,
  props: { as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'div' }, asChild: { type: Boolean, default: false } },
  slots: Object as SlotsType<{ default: (props: ComboboxRootSlotProps) => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const root = useRoot('ComboboxContent')
    const { present, elementRef, attributes } = useOverlayContent(root.overlay)
    return (): VNodeChild => root.overlay.unmountOnExit.value && !present.value ? null : h(Primitive, mergeProps(attrs, {
      as: props.as, asChild: props.asChild, elementRef: (node: unknown) => { elementRef(node) },
      role: 'listbox',
      ...(root.overlay.label.value === undefined ? {} : { 'aria-label': root.overlay.label.value }),
      ...attributes(),
      ...(attrs['id'] === undefined ? {} : { id: attrs['id'] }),
    }), { default: () => slots['default']?.(root.slot.live) })
  },
})

export const ComboboxItem = /* @__PURE__ */ (() => defineComponent({
  name: 'SectileComboboxItem', inheritAttrs: false,
  props: { value: { type: String, required: true }, disabled: { type: Boolean, default: false }, ...partProps },
  slots: Object as SlotsType<{ default: (props: ComboboxItemSlotProps) => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const root = useRoot('ComboboxItem'); const state = computed<ComboboxItemSlotProps>(() => ({
      value: props.value, selected: root.isSelected(props.value),
      highlighted: root.isHighlighted(props.value), disabled: root.slot.value.disabled || props.disabled,
    }))
    return (): VNodeChild => h(Primitive, mergeProps(attrs, {
      as: props.as, asChild: props.asChild, elementRef: (node: unknown) => { if (node instanceof HTMLElement) root.registerItem(node, props.value, state.value.disabled) },
      role: 'option', hidden: !root.matchesItem(props.value),
      'aria-selected': String(state.value.selected), 'aria-disabled': state.value.disabled ? 'true' : undefined,
      'data-sectile-combobox-id': props.value, 'data-disabled': state.value.disabled ? 'true' : undefined,
      'data-scope': 'combobox', 'data-part': 'item', 'data-selected': state.value.selected ? '' : undefined,
      'data-highlighted': state.value.highlighted ? '' : undefined,
    }), { default: () => slots['default']?.(state.value) })
  },
}))()

export const ComboboxEmpty = /* @__PURE__ */ (() => defineComponent({
  name: 'SectileComboboxEmpty', inheritAttrs: false, props: { ...partProps, ...conditionalPresenceProps },
  slots: Object as SlotsType<{ default: (props: ComboboxRootSlotProps) => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const root = useRoot('ComboboxEmpty')
    const active = computed(() => !root.hasMatches())
    const forcePresent = computed(() => props.forcePresent)
    const presence = useConditionalPresence(active, forcePresent)
    return (): VNodeChild => {
      const inactivePresent = !active.value && presence.present.value
      return h(Primitive, mergeProps(attrs, {
        as: props.as,
        asChild: props.asChild,
        elementRef: presence.register,
        // A status region registered before its text appears (implicitly polite).
        role: 'status',
        hidden: presence.hidden.value,
        ...(inactivePresent ? { inert: true, 'aria-hidden': 'true' } : {}),
        'data-scope': 'combobox',
        'data-part': 'empty',
        'data-state': active.value ? 'visible' : 'hidden',
      }), { default: () => slots['default']?.(root.state.value) })
    }
  },
}))()

function inputAttributes(root: Context): Record<string, unknown> {
  const { label, controls, open } = root.overlay
  return {
    role: 'combobox', 'aria-autocomplete': 'list',
    // A combobox opens a listbox unless it says otherwise.
    ...overlayTriggerAttributes(open.value, { haspopup: undefined, controls: controls.value }),
    ...(label.value === undefined ? {} : { 'aria-label': label.value }),
  }
}

function useRoot(part: string): Context { const root = inject<Context>(key); if (root === undefined) throw new TypeError(`${part} must be used inside ComboboxRoot.`); return root }

function sameComboboxItems(
  items: readonly ComboboxItemDefinition<string>[],
  previousItems: readonly ComboboxItemDefinition<string>[],
): boolean {
  return items.length === previousItems.length
    && items.every((item, index) => {
      const previousItem = previousItems[index]
      return previousItem !== undefined
        && item.id === previousItem.id
        && item.label === previousItem.label
    })
}
