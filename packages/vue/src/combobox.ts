import {
  computed, defineComponent, h, inject, mergeProps, provide,
  shallowRef, watch, type ComputedRef, type PropType, type ShallowRef, type SlotsType, type VNodeChild,
} from 'vue'
import { okResult } from '@sectile/core/result'
import type { ComboboxState } from '@sectile/core/combobox'
import {
  connectCombobox, createComboboxController, type ComboboxAnchorTo, type ComboboxConfiguration, type ComboboxConnection, type ComboboxController,
  type ComboboxControlledValues, type ComboboxItem as ComboboxItemDefinition, type ComboboxPolicies,
} from '@sectile/dom/combobox'
import { stableIDElementToken } from '@sectile/dom/identity'
import { createTextState, type TextState } from '@sectile/dom/text'
import { Primitive, type PrimitiveAs } from './primitive.js'
import { anchoredPopupProps } from './internal/position-options.js'
import { overlayTriggerAttributes, useOverlayContent, type OverlayContext, type OverlayRootEmit } from './overlay/overlay-root.js'
import { choicePopupEmits, type ChoicePopupOpenChangeRequestHandler, type ChoicePopupRootExpose, type ChoicePopupRootProps } from './overlay/popup-choice.js'
import { listPopupOperations, useEditableChoicePopup, type EditableChoicePopup } from './overlay/popup-editable.js'
import { useFormControlFlags, useNativeInputFormControl } from './form/control.js'
import { captureCollectionSlot, keepIDs, projectActiveItem } from './internal/collection.js'
import { keepRules, ownedCursor, ownedValue, useOwnedControl } from './internal/composite-control.js'
import { useControlledStateInvariant } from './internal/controlled-state.js'
import { createElementRegistry, useItemElement, type ElementRegistry } from './internal/element-connection.js'
import { highlightEmits, highlightProps, type HighlightProps } from './internal/highlight.js'
import { ownedText, type TextModelModifiers } from './internal/owned-text.js'
import { useNextTickTask } from './internal/scheduled-task.js'
import {
  conditionalPresenceProps,
  useConditionalPresence,
  type ConditionalPresenceProps,
} from './presence/conditional-presence.js'
export type { LayerCloseReason, PopupOpenChangeRequestDetails } from '@sectile/dom/dialog'
/** For an owner of the open state that opens from input of its own, which asks like any other. */
export { requestOpenChange } from '@sectile/dom/dialog'

export interface ComboboxRootProps extends ChoicePopupRootProps, HighlightProps {
  /**
   * The candidates in their order. While something is searched, another array is the answer to it and offers its first
   * match, so an owner that searches elsewhere gives a new array only once it has the candidates.
   */
  readonly items: readonly ComboboxItemDefinition<string>[]
  /** The chosen candidate. It stays while the candidates do not hold it, as after a search for something else. */
  readonly modelValue?: string | null
  readonly defaultValue?: string | null
  readonly inputValue?: string
  readonly inputValueModifiers?: Pick<TextModelModifiers, 'trim'>
  /** Defaults to the label of the value. */
  readonly defaultInputValue?: string
  /** Candidates that show and cannot be chosen. */
  readonly disabledItems?: readonly string[]
  readonly disabled?: boolean
  readonly?: boolean
  readonly label?: string
  /** What the popup is placed against: the whole input or the text caret in it. Default `input`. */
  readonly anchorTo?: ComboboxAnchorTo
  /** `none` tells assistive technology that the candidates stay the same whatever is typed. Default `list`. */
  readonly autocomplete?: 'list' | 'none'
  /** True when the list is part of the surrounding content, which then owns Escape and any layer. */
  readonly inline?: boolean
  /** DOM option IDs; logical item values remain unchanged. */
  readonly itemID?: (id: string) => string
  /** A new function in `policies` is asked for every candidate, so keep the same one while its answers stay the same. */
  readonly policies?: ComboboxPolicies<string>
  readonly as?: PrimitiveAs
  readonly asChild?: boolean
}
export interface ComboboxRootExpose extends ChoicePopupRootExpose {
  /** Asks the owners to give up the value and the text, as a button beside the input does. False while neither can change. */
  clear(): boolean
}
export type ComboboxOpenChangeRequestHandler = ChoicePopupOpenChangeRequestHandler
export interface ComboboxRootSlotProps { readonly value: string | null; readonly inputValue: string; readonly highlightedValue: string | null; readonly open: boolean; readonly disabled: boolean; readonly: boolean }
export interface ComboboxItemProps { readonly value: string; readonly disabled?: never; readonly as?: PrimitiveAs; readonly asChild?: boolean }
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
  readonly autocomplete: ComputedRef<'list' | 'none'>
  readonly state: ComputedRef<ComboboxRootSlotProps>
  readonly slot: ReturnType<typeof captureCollectionSlot<ComboboxRootSlotProps>>
  readonly items: Pick<ElementRegistry, 'register' | 'release'>
  elementID(id: string): string
  isSelected(id: string): boolean
  isHighlighted(id: string): boolean
  isDisabled(id: string): boolean
  readonly matchingItems: ComputedRef<readonly ComboboxItemDefinition<string>[]>
  matchesItem(id: string): boolean
  registerInput(element?: HTMLInputElement | HTMLTextAreaElement, manageText?: boolean): void
  setInputComposing(composing: boolean): void
  /** A person is done with the text of the input. */
  finishInput(): void
  reset(): void
}
const key = Symbol('SectileComboboxRoot')
const empty: readonly string[] = /* @__PURE__ */ Object.freeze([])
const partProps = { as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'span' }, asChild: { type: Boolean, default: false } }

const ComboboxRootImplementation = /* @__PURE__ */ defineComponent({
  name: 'SectileComboboxRoot', inheritAttrs: false,
  props: {
    items: { type: Array as PropType<readonly ComboboxItemDefinition<string>[]>, required: true },
    modelValue: { type: String as PropType<string | null>, default: undefined }, defaultValue: { type: String as PropType<string | null>, default: null },
    inputValue: { type: String, default: undefined }, defaultInputValue: { type: String, default: undefined },
    inputValueModifiers: { type: Object as PropType<Pick<TextModelModifiers, 'trim'>>, default: undefined },
    ...highlightProps,
    disabledItems: { type: Array as PropType<readonly string[]>, default: () => empty },
    disabled: { type: Boolean, default: false }, readonly: { type: Boolean, default: false }, label: { type: String, default: undefined },
    ...anchoredPopupProps,
    unmountOnExit: { type: Boolean, default: false },
    inline: { type: Boolean, default: false },
    anchorTo: { type: String as PropType<ComboboxAnchorTo>, default: 'input' },
    autocomplete: { type: String as PropType<'list' | 'none'>, default: 'list' },
    itemID: Function as PropType<(id: string) => string>,
    policies: { type: Object as PropType<ComboboxPolicies<string>>, default: undefined },
    as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'div' }, asChild: { type: Boolean, default: false },
  },
  emits: {
    'update:modelValue': (_value: string | null): boolean => true,
    'update:inputValue': (_value: string): boolean => true,
    /** Tells of each text that is searched for, and of an empty one once nothing is searched any more. */
    search: (_query: string): boolean => true,
    ...choicePopupEmits,
    ...highlightEmits,
    accept: (_value: string): boolean => true,
  },
  slots: Object as SlotsType<{ default: (props: ComboboxRootSlotProps) => VNodeChild }>,
  setup(props, { attrs, emit, expose, slots }) {
    type State = ComboboxState<string>
    type Configuration = ComboboxConfiguration<string>
    const flags = useFormControlFlags(props)
    const disabled = computed(() => flags.value.disabled), readonly = computed(() => flags.value.readonly)
    let input: HTMLInputElement | HTMLTextAreaElement | undefined
    let manageText = true
    /** Whether the overlay root passes the open state on, after what else an attached popup takes over first. */
    let opening = false
    /** Whether the connection has not been given the candidates yet. */
    let unfilled = false
    /** The text that the owner was asked for, with a caret and a composition that the text of the owner does not tell. */
    let asked: TextState | undefined
    const ownedInput = ownedText(() => props.inputValue, () => props.inputValueModifiers, () => input)

    const popup: EditableChoicePopup<ComboboxConnection<string>> = useEditableChoicePopup<ComboboxConnection<string>>({
      ...listPopupOperations,
      scope: 'combobox', disabled: () => disabled.value, inline: () => props.inline,
      retire: (connection) => {
        // The input method lets go of the input together with the connection.
        if (connection.getSnapshot().state.text.composition !== null) connection.handleEvent({ type: 'text', event: { type: 'composition-commit' } })
        if (asked?.composition != null) asked = undefined
      },
      connect: (list) => {
        if (input === undefined) return undefined
        unfilled = true
        return connectCombobox({
          ...list, controller, input, manageText, inline: popup.inline.value, anchorTo: props.anchorTo, autocomplete: props.autocomplete,
          isInputComposing: popup.editing, getItemElementID: elementID, onUpdate: popup.update,
        })
      },
      syncOpen: () => {
        opening = true
        try { control.update() } finally { opening = false }
        return okResult(undefined)
      },
      publish: () => {
        if (!unfilled) return
        unfilled = false
        elements.refresh()
      },
    }, props, emit as unknown as OverlayRootEmit)
    const { active, open } = popup.context
    const elementID = (id: string): string => props.itemID?.(id) ?? `${popup.context.contentID}-${stableIDElementToken(id)}`

    // A copy for each array that arrives, also for one that its owner changes in place.
    const items = computed(() => Object.freeze(props.items.map((item) => { void item.id; void item.label; return item })))
    const disabledItems = computed<readonly string[]>((previous) => {
      if (props.disabledItems.length === 0) return empty
      const known = new Set(items.value.map(({ id }) => id))
      return keepIDs(previous, props.disabledItems.filter((id) => known.has(id)))
    })
    const policies = computed<ComboboxPolicies<string> | undefined>((previous) => keepRules(previous, props.policies))
    const initialValue = props.defaultValue, initialInput = props.defaultInputValue, initialOpen = props.defaultOpen
    const controlledOpen = props.open !== undefined
    const startingText = ({ items }: Configuration): string => {
      const value = props.modelValue === undefined ? initialValue : props.modelValue
      return props.inputValue ?? initialInput ?? items.find(({ id }) => id === value)?.label ?? ''
    }
    const initialHighlight = props.defaultHighlightedValue
    const highlighted = ownedCursor<State, Configuration>({
      name: ['ComboboxRoot', 'highlightedValue'], read: () => props.highlightedValue, initial: initialHighlight ?? null,
      kept: (state) => state.cursor.current, has: ({ items }, id) => items.some((item) => item.id === id),
      tell: (id) => { emit('update:highlightedValue', id) },
    })
    // The controller also serves SSR and outlives the connection of the input to it.
    const control = useOwnedControl<State, Configuration, ComboboxControlledValues<string>, ComboboxController<string>, ComboboxConnection<string>>({
      configuration: computed<Configuration>(() => ({
        items: items.value, disabledItems: disabledItems.value, disabled: disabled.value, readOnly: readonly.value,
        ...(policies.value === undefined ? {} : { policies: policies.value }),
      })),
      values: {
        value: ownedValue<State, Configuration, string | null>({
          name: ['ComboboxRoot', 'modelValue'], read: () => props.modelValue, initial: initialValue,
          tell: (value) => { emit('update:modelValue', value) },
        }),
        inputState: {
          controlled: useControlledStateInvariant('ComboboxRoot', 'inputValue', () => props.inputValue), source: computed(() => props.inputValue),
          take: ({ next, state }) => {
            if (state === null) return createTextState(startingText(next))
            const latest = asked ?? state.text, text = ownedInput.show(latest.snapshot.text)
            asked = undefined
            return text === undefined ? undefined : createTextState(text, input, latest)
          },
          hear: (next) => {
            const { snapshot: { text }, composition } = next
            asked = next
            emit('update:inputValue', text)
            // An owner of the text alone has nothing to answer to a composition that begins or ends, or to a caret.
            if (text === props.inputValue) control.update()
            else if (composition === null) control.awaitAnswer()
          },
        },
        open: {
          controlled: controlledOpen, source: computed(() => props.open),
          take: ({ state }) => state === null ? props.open ?? initialOpen
            : !controlledOpen ? undefined : popup.attached() && !opening ? state.popupOpen : props.open,
          // The overlay root hears of it, together with what the person did.
          hear: () => {},
        },
        highlightedValue: {
          ...highlighted,
          // Without a place of its own the popup opens on the value.
          take: (update) => update.state === null && !highlighted.controlled && initialHighlight === undefined ? undefined : highlighted.take(update),
        },
      },
      create: (options) => createComboboxController({
        ...options, onOpenChangeRequest: popup.overlay.openChange.request,
        onOpenChange: (change) => { popup.overlay.openChange.change(change.value, change) },
        onSearch: (query) => { emit('search', query) }, onAccept: (id) => { emit('accept', id) },
      }),
      connection: () => popup.connection(),
    })
    const { controller, configuration, state: accepted } = control
    const elements = createElementRegistry(() => popup.connection(), (connection, element, id) => { connection.setItemAttributes(element, { id }) },
      (connection, element, id) => { connection.releaseItem(element, id) })
    expose({
      requestClose: popup.requestClose,
      clear: () => popup.connection()?.handleEvent('clear') ?? controller.handleEvent('clear').ok,
    } satisfies ComboboxRootExpose)

    const state = computed<ComboboxRootSlotProps>(() => Object.freeze({
      value: accepted.value.value, inputValue: accepted.value.text.snapshot.text, highlightedValue: accepted.value.cursor.current,
      open: open.value, disabled: disabled.value, readonly: readonly.value,
    }))
    const slot = captureCollectionSlot(() => state.value)
    // The popup shows the live results while open and keeps what it last rendered open while it closes,
    // so an exit animation never shows results for the text an accepted item wrote into the input.
    // The record is taken after rendering: props update one at a time and the result slot reads them
    // synchronously, so the items can change while the open prop has not yet turned false.
    const query = computed(() => accepted.value.query ?? '')
    const liveView = computed(() => ({ items: configuration.value.items, query: query.value, matches: configuration.value.policies?.matches }))
    let shownView: typeof liveView.value | undefined
    watch(() => state.value.open ? liveView.value : undefined, (shown) => { if (shown !== undefined) shownView = shown }, { flush: 'post', immediate: true })
    const matchingItems = computed<readonly ComboboxItemDefinition<string>[]>(() => {
      const { items, query, matches } = state.value.open || shownView === undefined ? liveView.value : shownView
      return matches === undefined ? items : Object.freeze(items.filter(({ id, label }) => matches(label, query, id)))
    })
    const matchingIDs = computed<ReadonlySet<string>>(() => new Set(matchingItems.value.map(({ id }) => id)))
    const resetTask = useNextTickTask(() => { popup.reset(initialOpen, control.reset) })
    provide<Context>(key, {
      reset: resetTask.schedule,
      state, slot, active, overlay: popup.context, autocomplete: computed(() => props.autocomplete), items: elements, elementID,
      isSelected: projectActiveItem(() => state.value.value),
      isHighlighted: projectActiveItem(() => state.value.highlightedValue),
      isDisabled: (id) => { void configuration.value; return disabled.value || controller.isDisabled(id) !== false },
      matchesItem: (id) => matchingIDs.value.has(id), matchingItems,
      registerInput: (element, ownsText = true) => {
        if (input === element && manageText === ownsText) return
        const replaced = input !== element
        input = element; manageText = ownsText
        if (replaced) popup.replaceInput()
        else popup.rebuild()
      },
      setInputComposing: popup.setEditing,
      finishInput: () => {
        if (props.inputValueModifiers?.trim !== true) return
        ownedInput.finish()
        control.awaitAnswer()
      },
    })
    watch([() => props.inline, () => props.anchorTo, () => props.autocomplete], popup.rebuild)
    watch(() => props.itemID, () => { popup.connection()?.render() }, { flush: 'post' })
    return (): VNodeChild => h(Primitive, mergeProps(attrs, {
      as: props.as, asChild: props.asChild, 'data-scope': 'combobox', 'data-part': 'root',
      'data-state': slot.value.open ? 'open' : 'closed', 'data-disabled': disabled.value ? '' : undefined,
      'data-readonly': readonly.value ? '' : undefined,
    }), { default: () => slots['default']?.(slot.live) })
  },
})

export const ComboboxRoot = ComboboxRootImplementation as typeof ComboboxRootImplementation & {
  new(): InstanceType<typeof ComboboxRootImplementation> & ComboboxRootExpose
}

export type ComboboxValueChangeHandler = (value: string | null) => void
export type ComboboxInputValueChangeHandler = (value: string) => void
export type ComboboxSearchHandler = (query: string) => void
export type ComboboxOpenChangeHandler = (value: boolean) => void
export type ComboboxHighlightedValueChangeHandler = (value: string | null) => void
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
      disabled: root.state.value.disabled, readonly: root.state.value.readonly, onChange: root.finishInput,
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
    const { mounted, elementRef, attributes } = useOverlayContent(root.overlay)
    return (): VNodeChild => !mounted.value ? null : h(Primitive, mergeProps(attrs, {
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
  props: { value: { type: String, required: true }, disabled: { type: null as unknown as PropType<never> }, ...partProps },
  slots: Object as SlotsType<{ default: (props: ComboboxItemSlotProps) => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const root = useRoot('ComboboxItem')
    const elementRef = useItemElement(() => props.value, root.items)
    const state = computed<ComboboxItemSlotProps>(() => ({
      value: props.value, selected: root.isSelected(props.value),
      highlighted: root.isHighlighted(props.value), disabled: root.isDisabled(props.value),
    }))
    return (): VNodeChild => h(Primitive, mergeProps(attrs, {
      as: props.as, asChild: props.asChild, elementRef,
      id: root.elementID(props.value), role: 'option', hidden: !root.matchesItem(props.value),
      'aria-selected': String(state.value.selected), 'aria-disabled': state.value.disabled ? 'true' : undefined,
      'data-disabled': state.value.disabled ? 'true' : undefined,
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
    const active = computed(() => root.matchingItems.value.length === 0)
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
    role: 'combobox', 'aria-autocomplete': root.autocomplete.value,
    // A combobox opens a listbox unless it says otherwise.
    ...overlayTriggerAttributes(open.value, { haspopup: undefined, controls: controls.value }),
    ...(label.value === undefined ? {} : { 'aria-label': label.value }),
  }
}

function useRoot(part: string): Context { const root = inject<Context>(key); if (root === undefined) throw new TypeError(`${part} must be used inside ComboboxRoot.`); return root }
