import {
  computed, defineComponent, h, inject, mergeProps, onBeforeUnmount, onMounted, provide,
  shallowRef, watch, type InjectionKey, type PropType, type SlotsType, type VNodeChild,
} from 'vue'
import {
  createCascadeSelect, getCascadeSelectItemAttributes, getCascadeSelectTriggerAttributes, readCascadeSelectOpenIntent,
  type CascadeSelectConnection, type CascadeSelectItemDefinition, type CascadeSelectPolicies,
} from '@sectile/dom/cascade-select'
import { Primitive, type PrimitiveAs } from './primitive.js'
import { anchoredPopupProps } from './internal/position-options.js'
import { triggerDisabledAttributes } from './internal/part-contract.js'
import { overlayTriggerAttributes, useOverlayContent, type OverlayContext, type OverlayRootEmit } from './overlay/overlay-root.js'
import { choicePopupEmits, useChoicePopup, type ChoicePopupOpenChangeRequestHandler, type ChoicePopupRootExpose, type ChoicePopupRootProps } from './overlay/popup-choice.js'
import { visuallyHiddenInputStyle } from './input/native-input.js'
import { provideFormControlOwner } from './form/control.js'
import {
  hiddenSelectSubmissionCapabilities,
  useCompositeFormControl,
  useFormSubmissionProps,
  useFormControlFlags,
} from './form/control.js'
import { captureCollectionSlot } from './internal/collection.js'
import { useControlledStateInvariant } from './internal/controlled-state.js'
import { swipeToDismiss } from '@sectile/dom/placement'
import { sheetProps, type SheetRootProps, type SheetRootSlotProps } from './overlay/sheet.js'
import { createClosePart, createHandlePart, createOverlayPart } from './overlay/surface-parts.js'
import { HostPortal, useHostDirection } from './host-provider.js'
import { useConditionalPresenceRegistry } from './presence/conditional-presence.js'

import {
  cascadeChoicePartProps,
  createCascadeChoiceParts,
  useCascadeChoiceOwner,
  type CascadeChoiceColumnProps,
  type CascadeChoiceColumnSlotProps,
  type CascadeChoiceItemContext,
  type CascadeChoiceItemIndicatorProps,
  type CascadeChoiceItemProps,
  type CascadeChoiceItemSlotProps,
  type CascadeChoicePartProps,
  type CascadeChoiceRootContext,
  type CascadeChoiceRootState,
} from './internal/cascade-choice.js'
export type { LayerCloseReason, PopupOpenChangeRequestDetails } from '@sectile/dom/dialog'

export interface CascadeSelectRootProps extends ChoicePopupRootProps, SheetRootProps {
  readonly nodes: readonly CascadeSelectItemDefinition<string>[]
  readonly modelValue?: string | null
  readonly defaultValue?: string | null
  readonly disabledItems?: readonly string[]
  readonly disabled?: boolean
  readonly?: boolean
  readonly label?: string
  readonly name?: string
  readonly form?: string
  readonly required?: boolean
  readonly textValue?: (id: string) => string
  readonly policies?: CascadeSelectPolicies<string>
  readonly as?: PrimitiveAs
  readonly asChild?: boolean
}
export interface CascadeSelectRootExpose extends ChoicePopupRootExpose {}
export type CascadeSelectOpenChangeRequestHandler = ChoicePopupOpenChangeRequestHandler

export type CascadeSelectTextValueResolver = NonNullable<CascadeSelectRootProps['textValue']>
export interface CascadeSelectRootSlotProps extends CascadeChoiceRootState, SheetRootSlotProps { readonly open: boolean }
export type CascadeSelectColumnProps = CascadeChoiceColumnProps
export type CascadeSelectColumnSlotProps = CascadeChoiceColumnSlotProps
export type CascadeSelectItemProps = CascadeChoiceItemProps
export type CascadeSelectItemSlotProps = CascadeChoiceItemSlotProps
export type CascadeSelectItemIndicatorProps = CascadeChoiceItemIndicatorProps
export type CascadeSelectPartProps = CascadeChoicePartProps

interface RootContext extends CascadeChoiceRootContext<CascadeSelectRootSlotProps> {
  readonly overlay: OverlayContext
  registerTrigger(element?: HTMLButtonElement): void
  openFromTrigger(event: Event): void
}
const rootKey: InjectionKey<RootContext> = Symbol('SectileCascadeSelectRoot')
const itemKey: InjectionKey<CascadeChoiceItemContext> = Symbol('SectileCascadeSelectItem')
const partProps = cascadeChoicePartProps

const CascadeSelectRootImplementation = /* @__PURE__ */ defineComponent({
  __sectileFormLabelMode: 'labelledby',
  name: 'SectileCascadeSelectRoot', inheritAttrs: false,
  props: {
    nodes: { type: Array as PropType<readonly CascadeSelectItemDefinition<string>[]>, required: true }, modelValue: { type: String as PropType<string | null>, default: undefined }, defaultValue: { type: String as PropType<string | null>, default: null },
    disabledItems: { type: Array as PropType<readonly string[]>, default: () => [] },
    disabled: { type: Boolean, default: false }, readonly: { type: Boolean, default: false }, label: { type: String, default: undefined }, name: { type: String, default: undefined }, form: { type: String, default: undefined }, required: { type: Boolean, default: false },
    ...anchoredPopupProps, ...sheetProps,
    unmountOnExit: { type: Boolean, default: false },
    textValue: { type: Function as PropType<CascadeSelectTextValueResolver>, default: undefined }, policies: { type: Object as PropType<CascadeSelectPolicies<string>>, default: undefined },
    as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'div' }, asChild: { type: Boolean, default: false },
  },
  emits: { 'update:modelValue': (_value: string | null): boolean => true, ...choicePopupEmits, highlight: (_value: string | null): boolean => true },
  slots: Object as SlotsType<{ default: (props: CascadeSelectRootSlotProps) => VNodeChild }>,
  setup(props, { attrs, emit, expose, slots }) {
    const flags = useFormControlFlags(props)
    const direction = useHostDirection()
    const root = shallowRef<HTMLElement | null>(null)
    const trigger = shallowRef<HTMLButtonElement | null>(null)
    const submission = shallowRef<HTMLSelectElement | null>(null)
    const initialOpen = props.defaultOpen
    provideFormControlOwner()
    useControlledStateInvariant('CascadeSelectRoot', 'modelValue', () => props.modelValue)
    const choice = useCascadeChoiceOwner({
      nodes: () => props.nodes,
      disabledItems: () => props.disabledItems,
      owned: () => props.modelValue,
      initial: props.defaultValue,
      policies: () => props.policies,
    })
    // The connection still has the nodes and options of an earlier render.
    let stale = false
    let surface: HTMLElement | undefined
    // The connection that was given the items on the page.
    let filled: CascadeSelectConnection<string> | undefined
    watch([
      choice.tree, choice.disabledItems, () => flags.value.disabled, () => flags.value.readonly, () => props.label, () => props.policies, direction,
    ], ([tree], [previous]) => {
      stale = true
      // The columns follow in this render, before the connection for the new nodes.
      const left = tree !== previous && choice.follow(previous, overlay.open.value)
      popup.overlay.reconnect()
      // Only a node that left takes the value along.
      if (left && choice.controlled) emit('update:modelValue', null)
    })
    const popup = useChoicePopup<CascadeSelectConnection<string>>({
      scope: 'cascade-select', disabled: () => flags.value.disabled, readIntent: readCascadeSelectOpenIntent,
      connect: ({ list: _, ...popupOptions }, opening) => {
        if (root.value === null) return undefined
        stale = false
        surface = popupOptions.popup
        const { highlighted, path } = choice.state.value
        return createCascadeSelect({
          ...popupOptions, root: root.value, nodes: choice.nodes.value, disabledItems: choice.disabledItems.value, direction: direction.value,
          ...(props.policies === undefined ? {} : { policies: props.policies }),
          ...(choice.controlled ? { value: choice.known() } : { defaultValue: choice.known() }),
          ...(opening ? { defaultHighlightedValue: null } : { defaultHighlightedValue: highlighted, defaultPath: path }), readOnly: flags.value.readonly,
          onValueChange: (next) => { emit('update:modelValue', next) },
          onHighlightedValueChange: (next) => { emit('highlight', next) },
        })
      },
      syncOpen: (connection, open) => connection.syncControlledValues({
        open, ...(choice.controlled ? { value: stale ? connection.getSnapshot().state.value : choice.known() } : {}),
      }),
      publish: (connection) => {
        if (stale) return
        choice.accept(connection.getSnapshot().state)
        // An item that is rendered later, or that a step changes, registers itself then.
        if (filled === connection) return
        filled = connection
        surface?.querySelectorAll<HTMLElement>('[data-sectile-cascade-select-id]').forEach((element) => {
          const id = element.dataset['sectileCascadeSelectId']
          if (id !== undefined && connection.tree.has(id)) connection.setItemAttributes(element, id)
        })
      },
    }, props, emit as unknown as OverlayRootEmit)
    const overlay = popup.overlay.context
    expose({ requestClose: popup.overlay.requestClose } satisfies CascadeSelectRootExpose)
    const state = computed<CascadeSelectRootSlotProps>(() => Object.freeze({ value: choice.value.value, valuePath: choice.valuePath.value, highlightedValue: choice.state.value.highlighted, path: choice.path.value, columns: choice.columns.value, open: overlay.open.value, sheet: overlay.sheet.value, disabled: flags.value.disabled, readonly: flags.value.readonly }))
    const slot = captureCollectionSlot(() => state.value)
    const submissionProps = useFormSubmissionProps({ element: submission, capabilities: hiddenSelectSubmissionCapabilities }, props)
    let mounted = false
    const participation = useCompositeFormControl({ root,
      focusTarget: () => overlay.active.value ? trigger.value : null,
      validationTarget: () => overlay.active.value ? root.value : null,
      submissions: [{ element: submission, capabilities: hiddenSelectSubmissionCapabilities }],
      reset: () => {
        queueMicrotask(() => {
          if (!mounted) return
          popup.overlay.resetOpen(initialOpen)
          choice.rest()
          choice.submit(submission.value)
        })
      },
    })
    const selectedIDSet = computed<ReadonlySet<string>>(() => new Set(choice.value.value === null ? [] : [choice.value.value]))
    const indicatorPresence = useConditionalPresenceRegistry(selectedIDSet)
    provide<RootContext>(rootKey, {
      state, slot: () => slot.live, item: choice.item, overlay, label: overlay.label, textValue: computed(() => props.textValue ?? ((id: string) => id)),
      disabledItems: choice.disabledIDs, branchItems: choice.branchItems, indicatorPresence,
      registerTrigger: (element) => { trigger.value = element ?? null; overlay.registerElement('trigger', element) },
      openFromTrigger: popup.openFromTrigger,
      registerColumn: (element, depth, label) => {
        if (!stale) popup.connection()?.setColumnAttributes(element, depth === 0 ? null : state.value.path[depth - 1] ?? null, label)
      },
      registerItem: (element, id) => { if (!stale) popup.connection()?.setItemAttributes(element, id) },
    })
    onMounted(() => { mounted = true; choice.submit(submission.value) })
    onBeforeUnmount(() => { mounted = false })
    watch(() => props.modelValue, () => {
      const connection = popup.connection()
      if (connection === undefined) { choice.rest(); return }
      if (stale) return
      const result = connection.syncControlledValues({
        value: choice.known(), ...(props.open === undefined ? {} : { open: overlay.open.value }),
      })
      if (!result.ok) throw new TypeError(result.error.message)
    })
    const registerRoot = (node: unknown): void => {
      const next = node instanceof HTMLElement ? node : null
      if (root.value === next) return
      root.value = next
      if (next !== null) popup.overlay.reconnect()
    }
    return (): VNodeChild => {
      const visual = h(Primitive, mergeProps(attrs, {
        as: props.as,
        asChild: props.asChild,
        elementRef: registerRoot,
        'data-scope': 'cascade-select',
        'data-part': 'root',
        dir: direction.value,
        'data-state': slot.live.open ? 'open' : 'closed',
      }, participation.controlProps.value), { default: () => slots['default']?.(slot.live) })
      if (!participation.participating && props.name === undefined && props.form === undefined && !props.required) return visual
      return [visual, h('select', {
        ref: (element: unknown) => { submission.value = element instanceof HTMLSelectElement ? element : null },
        ...submissionProps.value,
        value: choice.known() ?? '',
        tabindex: -1,
        'aria-hidden': 'true',
        style: visuallyHiddenInputStyle,
      }, choice.submissionOptions(props.textValue))]
    }
  },
})
export const CascadeSelectRoot = CascadeSelectRootImplementation as typeof CascadeSelectRootImplementation & {
  new(): InstanceType<typeof CascadeSelectRootImplementation> & CascadeSelectRootExpose
}

export type CascadeSelectValueChangeHandler = (value: string | null) => void
export type CascadeSelectOpenChangeHandler = (value: boolean) => void
export type CascadeSelectHighlightHandler = (value: string | null) => void

export const CascadeSelectTrigger = defineComponent({
  name: 'SectileCascadeSelectTrigger', inheritAttrs: false,
  props: { as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'button' }, asChild: { type: Boolean, default: false } },
  slots: Object as SlotsType<{ default: (props: CascadeSelectRootSlotProps) => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const root = useRoot('CascadeSelectTrigger'), { overlay } = root
    return (): VNodeChild => h(Primitive, mergeProps(attrs, {
      as: props.as, asChild: props.asChild,
      elementRef: (node: unknown) => { root.registerTrigger(node instanceof HTMLButtonElement ? node : undefined) },
      onClick: root.openFromTrigger, onKeydown: root.openFromTrigger,
      type: props.as === 'button' ? 'button' : undefined, ...triggerDisabledAttributes(root.state.value.disabled),
      ...getCascadeSelectTriggerAttributes({ open: root.state.value.open, ...(root.label.value === undefined ? {} : { label: root.label.value }) }),
      ...overlayTriggerAttributes(root.state.value.open, { haspopup: 'listbox', controls: overlay.controls.value }),
      'data-scope': 'cascade-select', 'data-part': 'trigger',
    }), { default: () => slots['default']?.(root.state.value) })
  },
})

export const CascadeSelectValue = defineComponent({ name: 'SectileCascadeSelectValue', inheritAttrs: false, props: { placeholder: { type: String, default: '' }, separator: { type: String, default: ' / ' }, ...partProps }, slots: Object as SlotsType<{ default: (props: CascadeSelectRootSlotProps) => VNodeChild }>, setup(props, { attrs, slots }) { const root = useRoot('CascadeSelectValue'); return (): VNodeChild => h(Primitive, mergeProps(attrs, { as: props.as, asChild: props.asChild, 'data-scope': 'cascade-select', 'data-part': 'value', 'data-placeholder': root.state.value.valuePath.length === 0 ? '' : undefined }), { default: () => slots['default']?.(root.state.value) ?? (root.state.value.valuePath.length === 0 ? props.placeholder : root.state.value.valuePath.map(root.textValue.value).join(props.separator)) }) } })

export const CascadeSelectContent = defineComponent({
  name: 'SectileCascadeSelectContent', inheritAttrs: false,
  props: { as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'div' }, asChild: { type: Boolean, default: false } },
  slots: Object as SlotsType<{ default: (props: CascadeSelectRootSlotProps) => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const root = useRoot('CascadeSelectContent')
    const { mounted, elementRef, attributes } = useOverlayContent(root.overlay)
    return (): VNodeChild => !mounted.value ? null : h(Primitive, mergeProps(attrs, {
      as: props.as, asChild: props.asChild, elementRef: (node: unknown) => { elementRef(node) },
      role: 'group', ...(root.label.value === undefined ? {} : { 'aria-label': root.label.value }),
      ...attributes(),
    }), { default: () => slots['default']?.(root.slot()) })
  },
})

const cascadeSelectParts = createCascadeChoiceParts<CascadeSelectRootSlotProps>({
  scope: 'cascade-select',
  componentName: 'CascadeSelect',
  itemAttribute: 'data-sectile-cascade-select-id',
  rootKey,
  itemKey,
  itemAttributes: getCascadeSelectItemAttributes,
})

export const CascadeSelectColumn = cascadeSelectParts.Column
export const CascadeSelectItem = cascadeSelectParts.Item
export const CascadeSelectItemIndicator = cascadeSelectParts.ItemIndicator
export const CascadeSelectItemChevron = cascadeSelectParts.ItemChevron

const useOverlay = (part: string): OverlayContext => useRoot(part).overlay
export const CascadeSelectPortal = HostPortal
/** The backdrop of the columns while they are a sheet; otherwise it renders nothing. */
export const CascadeSelectOverlay = /* @__PURE__ */ createOverlayPart('SectileCascadeSelectOverlay', useOverlay, true)
/** The grip of the columns while they are a sheet. While it is mounted, swiping that sheet down closes it. */
export const CascadeSelectHandle = /* @__PURE__ */ createHandlePart('SectileCascadeSelectHandle', useOverlay, swipeToDismiss)
export const CascadeSelectClose = /* @__PURE__ */ createClosePart('SectileCascadeSelectClose', useOverlay)

function useRoot(part: string): RootContext { const root = inject<RootContext>(rootKey); if (root === undefined) throw new TypeError(`${part} must be used inside CascadeSelectRoot.`); return root }
