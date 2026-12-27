import {
  computed, defineComponent, h, inject, mergeProps, onBeforeUnmount, onMounted, provide,
  shallowRef, watch, type Component, type ComputedRef, type PropType, type ShallowRef, type SlotsType, type VNodeChild,
} from 'vue'
import { stableIDElementToken } from '@sectile/dom/identity'
import { createSelect, getSelectItemAttributes, getSelectListAttributes, readSelectOpenIntent, type SelectConnection, type SelectControlledValues, type SelectPolicies } from '@sectile/dom/select'
import { Primitive, type PrimitiveAs } from './primitive.js'
import { anchoredPopupProps } from './internal/position-options.js'
import { triggerDisabledAttributes } from './internal/part-contract.js'
import { overlayTriggerAttributes, useOverlayContent, type OverlayContext, type OverlayRootEmit } from './overlay/overlay-root.js'
import { choicePopupEmits, useChoicePopup, type ChoicePopupOpenChangeRequestHandler, type ChoicePopupRootExpose, type ChoicePopupRootProps } from './overlay/popup-choice.js'
import { swipeToDismiss } from '@sectile/dom/placement'
import { sheetProps, type SheetRootProps, type SheetRootSlotProps } from './overlay/sheet.js'
import { createClosePart, createHandlePart, createOverlayPart } from './overlay/surface-parts.js'
import { visuallyHiddenInputStyle } from './input/native-input.js'
import {
  hiddenSelectSubmissionCapabilities, namedWithText, provideFormControlOwner,
  useFormFieldDefaults, useFormMetadataPresence, useFormSubmissionProps,
  type FormControlRegistration,
  useFormControlFlags,
} from './form/control.js'
import { useValueButtonControl, valueButtonCapabilities } from './form/value-button.js'
import { HostPortal } from './host-provider.js'
import {
  conditionalPresenceProps,
  useConditionalPresenceRegistry,
  type ConditionalPresenceProps,
  type ConditionalPresenceRegistry,
} from './presence/conditional-presence.js'
import { captureCollectionSlot, projectActiveItem, reconcileCollectionState } from './internal/collection.js'
import { useControlledStateInvariant } from './internal/controlled-state.js'
import { followHighlight, highlightEmits, highlightProps, useOwnedHighlight, useRestingHighlight, type HighlightProps } from './internal/highlight.js'
import { withSubmission } from './internal/template-scope.js'
import { useTypeahead } from './internal/typeahead.js'
import type { TypeaheadRules } from '@sectile/core/typeahead'
export type { TypeaheadRules } from '@sectile/core/typeahead'
export type { LayerCloseReason, PopupOpenChangeRequestDetails } from '@sectile/dom/dialog'

export interface SelectRootProps extends ChoicePopupRootProps, SheetRootProps, HighlightProps {
  readonly items: readonly string[]
  readonly modelValue?: string | null
  readonly defaultValue?: string | null
  readonly disabledItems?: readonly string[]
  readonly disabled?: boolean
  readonly?: boolean
  readonly label?: string
  readonly name?: string
  readonly form?: string
  readonly required?: boolean
  readonly formOptions?: 'all' | 'selected'
  /** Declared mounted IDs; undefined preserves complete-list ARIA publication. */
  readonly renderedItems?: readonly string[] | undefined
  /** The name of an item as a person reads it, by which typed letters find it. Defaults to its ID. */
  readonly textValue?: (id: string) => string
  /** How typed letters are compared with the names, and how long they wait for the next one. */
  readonly typeahead?: TypeaheadRules
  readonly policies?: SelectPolicies<string>
  readonly as?: PrimitiveAs
  readonly asChild?: boolean
}
export interface SelectRootExpose extends ChoicePopupRootExpose {}
export type SelectOpenChangeRequestHandler = ChoicePopupOpenChangeRequestHandler

export type SelectTextValueResolver = NonNullable<SelectRootProps['textValue']>
export interface SelectRootSlotProps extends SheetRootSlotProps { readonly value: string | null; readonly highlightedValue: string | null; readonly open: boolean; readonly disabled: boolean; readonly: boolean }
export interface SelectItemProps { readonly value: string; readonly disabled?: never; readonly as?: PrimitiveAs; readonly asChild?: boolean }
export interface SelectItemSlotProps { readonly value: string; readonly selected: boolean; readonly highlighted: boolean; readonly disabled: boolean }
export interface SelectPartProps { readonly as?: PrimitiveAs; readonly asChild?: boolean }
export interface SelectItemIndicatorProps extends SelectPartProps, ConditionalPresenceProps {}
export interface SelectPortalProps { readonly to?: string | HTMLElement; readonly disabled?: boolean; readonly defer?: boolean }

interface RootContext {
  readonly resetRevision: Readonly<ShallowRef<number>>
  readonly formControl: FormControlRegistration
  readonly overlay: OverlayContext
  readonly state: ComputedRef<SelectRootSlotProps>
  slot(): SelectRootSlotProps
  isSelected(id: string): boolean
  isHighlighted(id: string): boolean
  /** Narrow read-only flag so list rendering does not track cursor movement. */
  readonly readOnly: ComputedRef<boolean>
  readonly textValue: ComputedRef<(id: string) => string>
  readonly disabledItems: ComputedRef<ReadonlySet<string>>
  readonly indicatorPresence: ConditionalPresenceRegistry
  isItemRendered(id: string): boolean
  itemID(id: string): string
  registerTrigger(element?: HTMLButtonElement): void
  registerItem(element: HTMLElement, id: string): void
  openFromTrigger(event: Event): void
}
interface ItemContext { readonly state: ComputedRef<SelectItemSlotProps> }
const rootKey = Symbol('SectileSelectRoot'); const itemKey = Symbol('SectileSelectItem')
const partProps = { as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'span' }, asChild: { type: Boolean, default: false } }

const SelectRootImplementation = /* @__PURE__ */ defineComponent({
  __sectileFormLabelMode: 'for',
  name: 'SectileSelectRoot', inheritAttrs: false,
  props: {
    items: { type: Array as PropType<readonly string[]>, required: true }, modelValue: { type: String as PropType<string | null>, default: undefined },
    defaultValue: { type: String as PropType<string | null>, default: null }, ...highlightProps,
    disabledItems: { type: Array as PropType<readonly string[]>, default: () => [] }, disabled: { type: Boolean, default: false },
    readonly: { type: Boolean, default: false }, label: { type: String, default: undefined }, name: { type: String, default: undefined },
    form: { type: String, default: undefined }, required: { type: Boolean, default: false },
    formOptions: { type: String as PropType<'all' | 'selected'>, default: 'all' },
    renderedItems: { type: Array as PropType<readonly string[] | undefined>, default: undefined },
    textValue: { type: Function as PropType<SelectTextValueResolver>, default: undefined },
    typeahead: { type: Object as PropType<TypeaheadRules>, default: undefined },
    ...anchoredPopupProps, ...sheetProps,
    unmountOnExit: { type: Boolean, default: false },
    policies: { type: Object as PropType<SelectPolicies<string>>, default: undefined },
    as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'div' }, asChild: { type: Boolean, default: false },
  },
  emits: {
    'update:modelValue': (_value: string | null): boolean => true,
    ...highlightEmits,
    ...choicePopupEmits,
  },
  slots: Object as SlotsType<{ default: (props: SelectRootSlotProps) => VNodeChild }>,
  setup(props, { attrs, emit, expose, slots }) {
    const flags = useFormControlFlags(props)
    const initialValue = props.defaultValue, initialOpen = props.defaultOpen
    let resetPending = false
    const resetRevision = shallowRef(0)
    const root = shallowRef<HTMLElement>()
    const trigger = shallowRef<HTMLButtonElement>()
    const submissionElement = shallowRef<HTMLSelectElement | null>(null)
    const fieldDefaults = useFormFieldDefaults()
    const explicitSubmission = useFormMetadataPresence()
    const submission = {
      element: submissionElement,
      capabilities: hiddenSelectSubmissionCapabilities,
      get explicit() { return explicitSubmission.value },
    }
    const submissionProps = useFormSubmissionProps(submission, props)
    const localValue = shallowRef<string | null>(props.modelValue !== undefined ? props.modelValue : props.defaultValue)
    const valueControlled = useControlledStateInvariant('SelectRoot', 'modelValue', () => props.modelValue)
    const held = computed(() => valueControlled ? props.modelValue as string | null : localValue.value)
    // A value whose item is not there yet waits for it: the list shows nothing chosen, and the form submits nothing.
    const chosen = computed(() => held.value !== null && props.items.includes(held.value) ? held.value : null)
    // The application may know the name of a value that it gave before its item.
    const value = computed(() => valueControlled ? held.value : chosen.value)
    const highlight = useOwnedHighlight('SelectRoot', props, (id) => { emit('update:highlightedValue', id) })
    const known = (id: string | null): string | null => id !== null && props.items.includes(id) ? id : null
    // Where the first visit starts, if the application says so. Later ones start at the value.
    let entry = highlight.initial
    /** The highlight that the closed list keeps for the next visit. */
    const resting = (): string | null =>
      highlight.controlled ? known(highlight.held()) : entry === undefined ? chosen.value : known(entry)
    const highlighted = shallowRef<string | null>(resting())
    // True while the connection still has the items and options of an earlier render.
    let stale = false
    let listElement: HTMLElement | undefined
    // The connection that was given the items on the page.
    let filled: SelectConnection<string> | undefined
    const typeahead = useTypeahead(props)
    const disabledItems = (): readonly string[] => {
      if (props.disabledItems.length === 0) return props.disabledItems
      const items = new Set(props.items)
      return props.disabledItems.filter((id) => items.has(id))
    }
    watch([
      () => props.items, () => props.disabledItems, () => flags.value.disabled, () => flags.value.readonly, () => props.label,
      typeahead, () => props.policies,
    ], ([items], [previousItems]) => {
      stale = true
      const settled = reconcileCollectionState(items, held.value === null ? [] : [held.value],
        highlight.controlled ? highlight.held() : open.value ? highlighted.value : resting(),
        disabledItems(), 'single', { preserveNullCurrent: true, previousItems })
      const followed = highlight.controlled
        ? followHighlight(highlight.held(), { has: (id) => items.includes(id), had: (id) => previousItems.includes(id) }, settled.current)
        : undefined
      highlighted.value = followed === undefined ? settled.current : followed.current
      popup.overlay.reconnect()
      // Only an item that left takes its value along.
      if (settled.selectionChanged) {
        localValue.value = null
        if (valueControlled) emit('update:modelValue', null)
      }
      if (followed?.left === true && open.value) highlight.tell(followed.current)
    })
    const readValue = (connection: SelectConnection<string>): string | null => connection.getSnapshot().state.choice.selection.selected[0] ?? null
    /** What the application holds. A connection with earlier items keeps what it was given for them. */
    const ownerValues = (connection: SelectConnection<string>): SelectControlledValues<string> => ({
      ...(valueControlled ? { value: stale ? readValue(connection) : chosen.value } : {}),
      ...(highlight.controlled ? { highlightedValue: stale ? connection.getSnapshot().state.choice.cursor.current : known(highlight.held()) } : {}),
    })
    const popup = useChoicePopup<SelectConnection<string>>({
      scope: 'select', list: true, disabled: () => flags.value.disabled, readIntent: readSelectOpenIntent,
      connect: ({ list, ...options }, opening) => {
        if (root.value === undefined) return undefined
        if (list === undefined) throw new TypeError('SelectContent requires a SelectViewport around its items.')
        stale = false
        listElement = list
        return createSelect({
          ...options, root: root.value, list, items: props.items, disabledItems: disabledItems(), typeahead: typeahead.value,
          ...(props.policies === undefined ? {} : { policies: props.policies }),
          ...(valueControlled ? { value: chosen.value } : { defaultValue: chosen.value }),
          ...(highlight.controlled ? { highlightedValue: highlighted.value }
            : { defaultHighlightedValue: opening && entry === undefined ? null : highlighted.value }),
          readOnly: flags.value.readonly,
          onValueChange: (next) => { localValue.value = next; emit('update:modelValue', next) },
          onHighlightedValueChange: (next) => { if (!highlight.controlled) highlighted.value = next; highlight.tell(next) },
        })
      },
      syncOpen: (connection, open) => connection.syncControlledValues({ open, ...ownerValues(connection) }),
      publish: (connection) => {
        if (stale) return
        const next = readValue(connection)
        if (next !== null || chosen.value !== null) localValue.value = next
        highlighted.value = connection.getSnapshot().state.choice.cursor.current
        // An item that is rendered later, or that a step changes, registers itself then.
        if (filled === connection) return
        filled = connection
        listElement?.querySelectorAll<HTMLElement>('[data-sectile-select-id]').forEach((element) => {
          const id = element.dataset['sectileSelectId']
          if (id !== undefined) connection.setItemAttributes(element, id)
        })
      },
    }, props, emit as unknown as OverlayRootEmit)
    const overlay = popup.overlay.context, { active, open } = overlay
    /** Where the highlight is once nobody visits the list. */
    const rest = (): void => {
      entry = undefined
      highlighted.value = resting()
      highlight.rest(chosen.value)
    }
    useRestingHighlight({
      highlight, open: () => open.value, value: () => chosen.value, items: () => props.items, has: (items, id) => items.includes(id),
    }, rest)
    expose({ requestClose: popup.overlay.requestClose } satisfies SelectRootExpose)
    const itemID = (value: string): string => `${overlay.listID}-item-${stableIDElementToken(value)}`
    const state = computed<SelectRootSlotProps>(() => Object.freeze({
      value: value.value,
      highlightedValue: highlighted.value, open: open.value, sheet: overlay.sheet.value,
      disabled: flags.value.disabled, readonly: flags.value.readonly,
    }))
    const slot = captureCollectionSlot(() => state.value)
    const disabledIDs = computed<ReadonlySet<string>>(() => new Set(props.disabledItems))
    const renderedItems = computed<readonly string[] | undefined>(() => {
      const ids = props.renderedItems
      if (ids === undefined) return undefined
      if (!Array.isArray(ids) || ids.some(id => typeof id !== 'string')) throw new TypeError('SelectRoot renderedItems requires an array of IDs.')
      return ids
    })
    const selectedFormItems = computed<readonly string[]>(() => chosen.value === null ? [] : [chosen.value])
    const formControl: FormControlRegistration = {
      element: () => root.value ?? null,
      semanticControl: () => trigger.value ?? null,
      labelMode: 'for',
      capabilities: valueButtonCapabilities,
      focusTarget: () => active.value ? trigger.value ?? root.value ?? null : null,
      validationTarget: () => active.value ? root.value ?? null : null,
      submissions: [submission],
      reset: () => {
        if (resetPending) return
        resetPending = true
        queueMicrotask(() => {
          resetPending = false
          if (!mounted) return
          popup.overlay.resetOpen(initialOpen)
          localValue.value = initialValue
          rest()
          resetRevision.value++
        })
      },
    }
    const selectedIDSet = computed<ReadonlySet<string>>(() => new Set(value.value === null ? [] : [value.value]))
    const indicatorPresence = useConditionalPresenceRegistry(selectedIDSet)
    let mounted = false
    provide<RootContext>(rootKey, {
      formControl,
      resetRevision,
      state, overlay, readOnly: computed(() => flags.value.readonly), textValue: computed(() => props.textValue ?? ((id: string) => id)), itemID,
      slot: () => slot.live,
      isSelected: projectActiveItem(() => value.value),
      isHighlighted: projectActiveItem(() => highlighted.value),
      disabledItems: disabledIDs,
      isItemRendered: id => renderedItems.value?.includes(id) ?? true,
      indicatorPresence,
      registerTrigger: (element) => {
        trigger.value = element
        overlay.registerElement('trigger', element)
      },
      registerItem: (element, id) => { if (!stale) popup.connection()?.setItemAttributes(element, id) },
      openFromTrigger: popup.openFromTrigger,
    })
    onMounted(() => {
      mounted = true
      // A browser that comes back to a page restores what the select held before.
      if (submissionElement.value !== null) submissionElement.value.value = chosen.value ?? ''
    })
    onBeforeUnmount(() => { mounted = false })
    watch([() => props.modelValue, () => highlight.held()], () => {
      const connection = popup.connection()
      if (connection === undefined || stale) {
        if (highlight.controlled) highlighted.value = known(highlight.held())
        return
      }
      const result = connection.syncControlledValues({
        ...ownerValues(connection), ...(props.open === undefined ? {} : { open: open.value }),
      })
      if (!result.ok) throw new TypeError(result.error.message)
    })
    return (): VNodeChild => {
      if (props.formOptions !== 'all' && props.formOptions !== 'selected') throw new TypeError('SelectRoot formOptions requires all or selected.')
      const visual = h(Primitive, mergeProps(attrs, {
        as: props.as, asChild: props.asChild, elementRef: (node: unknown) => {
          const element = node instanceof HTMLElement ? node : undefined
          if (root.value === element) return
          root.value = element
          if (element !== undefined) popup.overlay.reconnect()
        },
        'data-scope': 'select', 'data-part': 'root', 'data-state': slot.value.open ? 'open' : 'closed',
      }), { default: () => slots['default']?.(slot.live) })
      if (fieldDefaults === undefined && props.name === undefined && props.form === undefined && !props.required) return visual
      return withSubmission(visual, h('select', {
        ref: submissionElement,
        ...submissionProps.value,
        value: chosen.value ?? '', tabindex: -1, 'aria-hidden': 'true', style: visuallyHiddenInputStyle,
      }, [h('option', { value: '', selected: chosen.value === null }), ...(props.formOptions === 'selected' ? selectedFormItems.value : props.items).map((id) => h('option', {
        // The value counts for the form also when nobody can choose it any more.
        value: id, selected: chosen.value === id, disabled: chosen.value !== id && disabledIDs.value.has(id),
      }, props.textValue?.(id) ?? id))]))
    }
  },
})

export const SelectRoot = SelectRootImplementation as typeof SelectRootImplementation & {
  new(): InstanceType<typeof SelectRootImplementation> & SelectRootExpose
}

export type SelectValueChangeHandler = (value: string | null) => void
export type SelectOpenChangeHandler = (value: boolean) => void
export type SelectHighlightedValueChangeHandler = (value: string | null) => void

export const SelectTrigger = defineComponent({
  name: 'SectileSelectTrigger', inheritAttrs: false,
  props: { as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'button' }, asChild: { type: Boolean, default: false } },
  slots: Object as SlotsType<{ default: (props: SelectRootSlotProps) => VNodeChild }>,
  setup(props, { attrs, slots }) { const root = useRoot('SelectTrigger')
    const participation = useValueButtonControl(root, () => root.state.value.value, root.overlay.label.value !== undefined)
    return (): VNodeChild => h(Primitive, mergeProps(attrs, namedWithText(participation.controlProps.value, attrs['id'] ?? participation.controlProps.value['id']), {
    as: props.as, asChild: props.asChild, elementRef: (node: unknown) => root.registerTrigger(node instanceof HTMLButtonElement ? node : undefined),
    onClick: root.openFromTrigger, onKeydown: root.openFromTrigger,
    type: props.as === 'button' ? 'button' : undefined, ...triggerDisabledAttributes(root.state.value.disabled),
    ...overlayTriggerAttributes(root.state.value.open, { haspopup: 'listbox', controls: root.overlay.controls.value }),
    ...(root.overlay.label.value === undefined ? {} : { 'aria-label': root.overlay.label.value }),
    'data-scope': 'select', 'data-part': 'trigger',
  }), { default: () => slots['default']?.(root.state.value) }) },
})

export const SelectValue = defineComponent({
  name: 'SectileSelectValue', inheritAttrs: false, props: { placeholder: { type: String, default: '' }, ...partProps },
  slots: Object as SlotsType<{ default: (props: SelectRootSlotProps) => VNodeChild }>,
  setup(props, { attrs, slots }) { const root = useRoot('SelectValue'); return (): VNodeChild => h(Primitive, mergeProps(attrs, {
    as: props.as, asChild: props.asChild, 'data-scope': 'select', 'data-part': 'value',
    'data-placeholder': root.state.value.value === null ? '' : undefined,
  }), { default: () => slots['default']?.(root.state.value) ?? (root.state.value.value === null ? props.placeholder : root.textValue.value(root.state.value.value)) }) },
})

export const SelectContent = defineComponent({
  name: 'SectileSelectContent', inheritAttrs: false,
  props: { as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'div' }, asChild: { type: Boolean, default: false } },
  slots: Object as SlotsType<{ default: (props: SelectRootSlotProps) => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const root = useRoot('SelectContent')
    // A field inside the popup, such as one that filters the list, is no second control of the form field.
    provideFormControlOwner()
    const { mounted, elementRef, attributes } = useOverlayContent(root.overlay)
    return (): VNodeChild => !mounted.value ? null : h(Primitive, mergeProps(attrs, {
      as: props.as, asChild: props.asChild, elementRef: (node: unknown) => { elementRef(node) },
      ...attributes(),
    }), { default: () => slots['default']?.(root.slot()) })
  },
})

export const SelectItem = defineComponent({
  name: 'SectileSelectItem', inheritAttrs: false,
  props: { value: { type: String, required: true }, disabled: { type: null as unknown as PropType<never> }, as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'div' }, asChild: { type: Boolean, default: false } },
  slots: Object as SlotsType<{ default: (props: SelectItemSlotProps) => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const root = useRoot('SelectItem'); const state = computed<SelectItemSlotProps>(() => ({
      value: props.value, selected: root.isSelected(props.value), highlighted: root.isHighlighted(props.value),
      disabled: root.slot().disabled || root.disabledItems.value.has(props.value),
    }))
    provide<ItemContext>(itemKey, { state })
    return (): VNodeChild => h(Primitive, mergeProps(attrs, {
      as: props.as, asChild: props.asChild,
      elementRef: (node: unknown) => { if (node instanceof HTMLElement) root.registerItem(node, props.value) },
      id: root.itemID(props.value), ...getSelectItemAttributes(state.value),
      'data-sectile-select-id': props.value, 'data-scope': 'select', 'data-part': 'item',
      'data-selected': state.value.selected ? '' : undefined, 'data-highlighted': state.value.highlighted ? '' : undefined,
    }), { default: () => slots['default']?.(state.value) })
  },
})

export const SelectItemIndicator = defineComponent({
  name: 'SectileSelectItemIndicator', inheritAttrs: false, props: { ...partProps, ...conditionalPresenceProps },
  slots: Object as SlotsType<{ default: (props: SelectItemSlotProps) => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const root = useRoot('SelectItemIndicator')
    const item = useItem('SelectItemIndicator')
    return (): VNodeChild => {
      const state = item.state.value
      return h(Primitive, mergeProps(attrs, {
        as: props.as,
        asChild: props.asChild,
        elementRef: (element: unknown) => root.indicatorPresence.register(state.value, element),
        hidden: !root.indicatorPresence.isPresent(state.value, state.selected, props.forcePresent),
        'aria-hidden': 'true',
        'data-scope': 'select',
        'data-part': 'item-indicator',
        'data-state': state.selected ? 'checked' : 'unchecked',
      }), { default: () => slots['default']?.(state) })
    }
  },
})

/** The listbox around the items; the Content requires it. */
export const SelectViewport = defineComponent({
  name: 'SectileSelectViewport', inheritAttrs: false, props: { ...partProps, as: { ...partProps.as, default: 'div' } },
  setup(props, { attrs, slots }) {
    const root = useRoot('SelectViewport')
    const { overlay } = root
    const element = shallowRef<HTMLElement>()
    const descendant = computed(() => {
      const highlighted = root.slot().highlightedValue
      return highlighted === null || !root.isItemRendered(highlighted) ? undefined : root.itemID(highlighted)
    })
    // Written directly, so that moving the highlight does not render the list again.
    const initialDescendant = descendant.value
    watch([element, descendant], ([list, id]) => {
      if (id === undefined) list?.removeAttribute('aria-activedescendant')
      else list?.setAttribute('aria-activedescendant', id)
    }, { flush: 'post' })
    return (): VNodeChild => h(Primitive, mergeProps(attrs, {
      as: props.as, asChild: props.asChild,
      elementRef: (node: unknown) => {
        element.value = node instanceof HTMLElement ? node : undefined
        overlay.registerElement('list', element.value)
      },
      id: overlay.listID,
      ...getSelectListAttributes({ readOnly: root.readOnly.value, ...(overlay.label.value === undefined ? {} : { label: overlay.label.value }) }),
      'aria-activedescendant': initialDescendant,
      'data-scope': 'select', 'data-part': 'viewport',
    }), slots)
  },
})

export const SelectItemText = defineComponent({
  name: 'SectileSelectItemText', inheritAttrs: false, props: partProps,
  setup(props, { attrs, slots }) { useItem('SelectItemText'); return (): VNodeChild => h(Primitive, mergeProps(attrs, { as: props.as, asChild: props.asChild, 'data-scope': 'select', 'data-part': 'item-text' }), slots) },
})

export const SelectPortal = defineComponent({
  name: 'SectileSelectPortal',
  inheritAttrs: false,
  props: {
    to: { type: [String, Object] as PropType<string | HTMLElement>, default: undefined },
    disabled: { type: Boolean, default: false },
    defer: { type: Boolean, default: false },
  },
  setup(props, { slots }) { useRoot('SelectPortal'); return (): VNodeChild => h(HostPortal as Component, props, slots) },
})

const useOverlay = (part: string): OverlayContext => useRoot(part).overlay
/** The backdrop of the list while it is a sheet; otherwise it renders nothing. */
export const SelectOverlay = /* @__PURE__ */ createOverlayPart('SectileSelectOverlay', useOverlay, true)
/** The grip of the list while it is a sheet. While it is mounted, swiping that sheet down closes it. */
export const SelectHandle = /* @__PURE__ */ createHandlePart('SectileSelectHandle', useOverlay, swipeToDismiss)
export const SelectClose = /* @__PURE__ */ createClosePart('SectileSelectClose', useOverlay)

function useRoot(part: string): RootContext { const root = inject<RootContext>(rootKey); if (root === undefined) throw new TypeError(`${part} must be used inside SelectRoot.`); return root }
function useItem(part: string): ItemContext { const item = inject<ItemContext>(itemKey); if (item === undefined) throw new TypeError(`${part} must be used inside SelectItem.`); return item }
