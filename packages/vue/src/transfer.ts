import {
  computed, defineComponent, h, inject, mergeProps, onBeforeUnmount, provide, shallowRef, watch,
  type ComputedRef, type DefineSetupFnComponent, type EmitsToProps, type PropType, type PublicProps, type ShallowRef, type SlotsType, type VNodeChild,
} from 'vue'
import { getTransferItems, type TransferMoveEvent } from '@sectile/core/transfer'
import type { TreeNodeInput } from '@sectile/core/tree'
import type { TypeaheadRules } from '@sectile/core/typeahead'
import { stableIDElementToken } from '@sectile/dom/identity'
import { holdsFocus } from '@sectile/dom/interaction'
import { getListboxItemAttributes, getListboxRootAttributes } from '@sectile/dom/listbox'
import {
  connectTransfer,
  createTransferController,
  type TransferConfiguration,
  type TransferConnection,
  type TransferControlledValues,
  type TransferController,
  type TransferItemAttributes,
  type TransferMove as TransferMovedItems,
  type TransferPolicies,
  type TransferSide,
  type TransferState,
} from '@sectile/dom/transfer'
import {
  hiddenSelectSubmissionCapabilities,
  provideFormControlOwner,
  useCompositeFormControl,
  useFormControlFlags,
  useFormSubmissionProps,
} from './form/control.js'
import { joinDescriptions } from './internal/descriptions.js'
import { useHostDirection, useHostID } from './host-provider.js'
import { visuallyHiddenInputStyle } from './input/native-input.js'
import { captureCollectionSlot, keepIDs, projectActiveItem, projectItemMembership, sameIDs } from './internal/collection.js'
import { keepRules, ownedCursor, ownedIDs, useOwnedControl } from './internal/composite-control.js'
import { useControlledStateInvariant } from './internal/controlled-state.js'
import { useConnectedElements, useItemElement, useKeptFocus, type ElementRegistry } from './internal/element-connection.js'
import { triggerDisabledAttributes } from './internal/part-contract.js'
import { useNextTickTask } from './internal/scheduled-task.js'
import { withSubmission } from './internal/template-scope.js'
import { useTypeahead } from './internal/typeahead.js'
import { resolvePresenceElement } from './presence/conditional-presence.js'
import { Primitive, type PrimitiveAs } from './primitive.js'

export type { TransferPolicies, TransferSide } from '@sectile/dom/transfer'
export type { TypeaheadRules } from '@sectile/core/typeahead'
/** What went from one list to the other, and all nodes after it. */
export type { TransferMovedItems }

export interface TransferPartProps { readonly as?: PrimitiveAs; readonly asChild?: boolean }

export type TransferNode<ID extends string = string> =
  Omit<TreeNodeInput<ID>, 'parentID'> & { readonly parentID: NoInfer<ID> | null }

/** `Node` is the record of the application; a moved record keeps every field and changes only its `parentID`. */
export interface TransferRootProps<ID extends string = string, Node extends TransferNode<ID> = TransferNode<ID>> extends TransferPartProps {
  readonly nodes: readonly (Node & TransferNode<ID>)[]
  readonly sourceId: NoInfer<ID>
  readonly targetId: NoInfer<ID>
  /** Leaves the nodes with the application, so a move waits until it gives them back. */
  readonly controlled?: boolean
  readonly sourceValue?: readonly NoInfer<ID>[]
  readonly defaultSourceValue?: readonly NoInfer<ID>[]
  readonly targetValue?: readonly NoInfer<ID>[]
  readonly defaultTargetValue?: readonly NoInfer<ID>[]
  readonly sourceHighlightedValue?: NoInfer<ID> | null
  readonly defaultSourceHighlightedValue?: NoInfer<ID> | null
  readonly targetHighlightedValue?: NoInfer<ID> | null
  readonly defaultTargetHighlightedValue?: NoInfer<ID> | null
  readonly disabledItems?: readonly NoInfer<ID>[]
  readonly policies?: TransferPolicies<NoInfer<ID>>
  /** The name of an item as a person reads it, by which typed letters find it. Defaults to its ID. */
  readonly textValue?: (id: NoInfer<ID>) => string
  /** How typed letters are compared with the names, and how long they wait for the next one. */
  readonly typeahead?: TypeaheadRules
  readonly disabled?: boolean
  readonly readonly?: boolean
  readonly required?: boolean
  readonly name?: string
  readonly form?: string
}
export type TransferTextValueResolver<ID extends string = string> = NonNullable<TransferRootProps<ID>['textValue']>

export interface TransferRootSlotProps<ID extends string = string, Node extends TransferNode<ID> = TransferNode<ID>> {
  readonly nodes: readonly Node[]
  readonly sourceItems: readonly ID[]
  readonly targetItems: readonly ID[]
  readonly sourceValue: readonly ID[]
  readonly targetValue: readonly ID[]
  readonly sourceHighlightedValue: ID | null
  readonly targetHighlightedValue: ID | null
  readonly disabled: boolean
  readonly readonly: boolean
}
export type TransferEmits<ID extends string = string, Node extends TransferNode<ID> = TransferNode<ID>> = {
  'update:nodes': [nodes: readonly NoInfer<Node>[]]
  move: [moved: TransferMovedItems<NoInfer<ID>, NoInfer<Node>>]
  'update:sourceValue': [value: readonly NoInfer<ID>[]]
  'update:targetValue': [value: readonly NoInfer<ID>[]]
  'update:sourceHighlightedValue': [value: NoInfer<ID> | null]
  'update:targetHighlightedValue': [value: NoInfer<ID> | null]
  activate: [side: TransferSide, id: NoInfer<ID>]
}
export interface TransferSlots<ID extends string = string, Node extends TransferNode<ID> = TransferNode<ID>> {
  default?: (state: TransferRootSlotProps<ID, Node>) => VNodeChild
}
export interface TransferExpose<ID extends string = string> {
  readonly element: HTMLElement | null
  focus(side?: TransferSide): void
  /** Moves the chosen items that may go, or all of `ids`. */
  move(from: TransferSide, ids?: readonly NoInfer<ID>[]): boolean
  /** Moves every item on `from` that may go. */
  moveAll(from: TransferSide): boolean
}
export interface TransferListProps extends TransferPartProps { readonly side: TransferSide; readonly label?: string }
export interface TransferItemProps extends TransferPartProps { readonly value: string; readonly disabled?: never }
export interface TransferItemSlotProps { readonly value: string; readonly selected: boolean; readonly highlighted: boolean; readonly disabled: boolean }
export interface TransferMoveProps extends TransferPartProps {
  readonly from: TransferSide
  readonly disabled?: boolean
  /** Moves every item on `from` that may go instead of the chosen ones. Either way the part is disabled while none can. */
  readonly all?: boolean
}

type Sided<Value> = Readonly<Record<TransferSide, Value>>

interface Context {
  readonly slot: () => Readonly<TransferRootSlotProps>
  readonly direction: ComputedRef<'ltr' | 'rtl'>
  readonly disabled: ComputedRef<boolean>
  readonly readonly: ComputedRef<boolean>
  readonly controlProps: ComputedRef<Readonly<Record<string, unknown>>>
  readonly isSelected: Sided<(id: string) => boolean>
  readonly isHighlighted: Sided<(id: string) => boolean>
  readonly isListed: Sided<(id: string) => boolean>
  /** Whether a person may not choose an item that is in a list. */
  readonly isBarred: (id: string) => boolean
  readonly elementID: (side: TransferSide, id: string) => string
  readonly lists: Pick<ElementRegistry<TransferSide>, 'register' | 'release'>
  readonly items: ElementRegistry<TransferItemAttributes<string>>
  readonly focus: (side: TransferSide) => void
  readonly move: (event: TransferMoveEvent<string>) => boolean
  readonly canMove: (event: TransferMoveEvent<string>) => boolean
}

const key = /* @__PURE__ */ Symbol('SectileTransfer')
const listKey = /* @__PURE__ */ Symbol('SectileTransferList')
const empty: readonly string[] = /* @__PURE__ */ Object.freeze([])
const partProps = {
  as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'div' },
  asChild: { type: Boolean, default: false },
}

function useRoot(name: string): Context {
  const root = inject<Context>(key)
  if (root === undefined) throw new TypeError(`${name} must be used inside TransferRoot.`)
  return root
}

/** Saved public methods hold a port that the component takes back, and not the component with its page. */
function createExposure(target: TransferExpose): { readonly value: TransferExpose; readonly retire: () => void } {
  let port: TransferExpose | undefined = target
  return {
    value: {
      get element() { return port?.element ?? null },
      focus: (side) => { port?.focus(side) },
      move: (from, ids) => port?.move(from, ids) ?? false,
      moveAll: (from) => port?.moveAll(from) ?? false,
    },
    retire: () => { port = undefined },
  }
}

/**
 * Whether a list knows an item once `nodes` are taken. It also knows one that has left it, and one that is in the other
 * list, so that the control lets go of them instead of waiting for them.
 */
function createItemSearch(
  held: TransferState<string> | undefined,
  nodes: readonly TreeNodeInput<string>[],
  { sourceID, targetID }: Pick<TransferConfiguration<string>, 'sourceID' | 'targetID'>,
): (side: TransferSide, id: string) => boolean {
  let parents: ReadonlyMap<string, string | null> | undefined
  return (side, id) => {
    if (held !== undefined && getTransferItems(held, side).contains(id)) return true
    parents ??= new Map(nodes.map((node) => [node.id, node.parentID]))
    const parentID = parents.get(id)
    return parentID === (side === 'source' ? sourceID : targetID)
      || (held !== undefined && parentID === (side === 'source' ? targetID : sourceID))
  }
}

const RootImplementation = /* @__PURE__ */ defineComponent({
  __sectileFormLabelMode: 'labelledby',
  name: 'SectileTransferRoot',
  inheritAttrs: false,
  props: {
    nodes: { type: Array as PropType<readonly TreeNodeInput<string>[]>, required: true },
    sourceId: { type: String, required: true },
    targetId: { type: String, required: true },
    controlled: { type: Boolean, default: false },
    sourceValue: { type: Array as PropType<readonly string[]>, default: undefined },
    defaultSourceValue: { type: Array as PropType<readonly string[]>, default: () => empty },
    targetValue: { type: Array as PropType<readonly string[]>, default: undefined },
    defaultTargetValue: { type: Array as PropType<readonly string[]>, default: () => empty },
    sourceHighlightedValue: { type: String as PropType<string | null>, default: undefined },
    defaultSourceHighlightedValue: { type: String as PropType<string | null>, default: null },
    targetHighlightedValue: { type: String as PropType<string | null>, default: undefined },
    defaultTargetHighlightedValue: { type: String as PropType<string | null>, default: null },
    disabledItems: { type: Array as PropType<readonly string[]>, default: () => empty },
    policies: { type: Object as PropType<TransferPolicies<string>>, default: undefined },
    textValue: { type: Function as PropType<TransferTextValueResolver>, default: undefined },
    typeahead: { type: Object as PropType<TypeaheadRules>, default: undefined },
    disabled: { type: Boolean, default: undefined },
    readonly: { type: Boolean, default: undefined },
    required: { type: Boolean, default: undefined },
    name: String,
    form: String,
    ...partProps,
  },
  emits: {
    'update:nodes': (_value: readonly TreeNodeInput<string>[]) => true,
    move: (_moved: TransferMovedItems<string>) => true,
    'update:sourceValue': (_value: readonly string[]) => true,
    'update:targetValue': (_value: readonly string[]) => true,
    'update:sourceHighlightedValue': (_value: string | null) => true,
    'update:targetHighlightedValue': (_value: string | null) => true,
    activate: (_side: TransferSide, _id: string) => true,
  },
  slots: Object as SlotsType<TransferSlots>,
  setup(props, { attrs, emit, slots, expose }) {
    type State = TransferState<string>
    type Configuration = TransferConfiguration<string>
    const element = shallowRef<HTMLElement>(), submission = shallowRef<HTMLSelectElement>()
    const lists: Sided<ShallowRef<HTMLElement | undefined>> = { source: shallowRef(), target: shallowRef() }
    const direction = useHostDirection(), flags = useFormControlFlags(props), typeahead = useTypeahead(props)
    const disabledItems = computed<readonly string[]>((previous) => keepIDs(previous, props.disabledItems))
    const policies = computed<TransferPolicies<string> | undefined>((previous) => keepRules(previous, props.policies))

    // The connection is there before an owner hears of what the start changed.
    const connected = useConnectedElements(() => {
      const { source: { value: sourceRoot }, target: { value: targetRoot } } = lists
      return sourceRoot === undefined || targetRoot === undefined ? undefined : { sourceRoot, targetRoot }
    }, (roots): TransferConnection<string> => connectTransfer({ controller: control.controller, ...roots }))

    let controller: TransferController<string> | undefined
    /** The nodes that the application gave last. */
    let given = props.nodes
    let knows = createItemSearch(undefined, given, { sourceID: props.sourceId, targetID: props.targetId })
    const chosen = (side: TransferSide) => ownedIDs<State, Configuration>({
      name: ['TransferRoot', `${side}Value`], read: () => side === 'source' ? props.sourceValue : props.targetValue,
      initial: side === 'source' ? props.defaultSourceValue : props.defaultTargetValue,
      kept: (state) => state[side].selection.selected, has: (_configuration, id) => knows(side, id),
      tell: (value) => { if (side === 'source') emit('update:sourceValue', value); else emit('update:targetValue', value) },
    })
    const highlighted = (side: TransferSide) => ownedCursor<State, Configuration>({
      name: ['TransferRoot', `${side}HighlightedValue`],
      read: () => side === 'source' ? props.sourceHighlightedValue : props.targetHighlightedValue,
      initial: side === 'source' ? props.defaultSourceHighlightedValue : props.defaultTargetHighlightedValue,
      kept: (state) => state[side].cursor.current, has: (_configuration, id) => knows(side, id),
      tell: (value) => {
        if (side === 'source') emit('update:sourceHighlightedValue', value)
        else emit('update:targetHighlightedValue', value)
      },
    })
    const control = useOwnedControl<
      State, Configuration, TransferControlledValues<string>, TransferController<string>, TransferConnection<string>
    >({
      configuration: computed<Configuration>(() => {
        // Other nodes are taken as other lists are, since every item may change with them.
        void props.nodes
        return {
          sourceID: props.sourceId, targetID: props.targetId, disabledItems: disabledItems.value, typeahead: typeahead.value,
          disabled: flags.value.disabled, readOnly: flags.value.readonly, direction: direction.value,
          ...(policies.value === undefined ? {} : { policies: policies.value }),
        }
      }),
      values: {
        // The nodes are read first, since the other values name items among them.
        nodes: {
          controlled: useControlledStateInvariant('TransferRoot', 'controlled', () => props.controlled ? true : undefined),
          source: computed(() => props.nodes),
          take: ({ next, state }) => {
            const held = controller?.getSnapshot().state
            const fresh = state === null || held === undefined || props.nodes !== given
            given = props.nodes
            // Nodes that the control has already are no news to it.
            const nodes = fresh ? given : held.nodes
            knows = createItemSearch(held, nodes, next)
            return fresh || props.controlled ? nodes : undefined
          },
          hear: (nodes) => { emit('update:nodes', nodes) },
        },
        sourceValue: chosen('source'), targetValue: chosen('target'),
        sourceHighlightedValue: highlighted('source'), targetHighlightedValue: highlighted('target'),
      },
      create: (options) => {
        const created = createTransferController<string>({
          ...options, onMove: (moved) => { emit('move', moved) }, onActivate: (side, id) => { emit('activate', side, id) },
        })
        if (created.ok) controller = created.value
        return created
      },
      connection: () => connected.current(),
    })

    const disabled = computed(() => flags.value.disabled || !connected.active.value), readonly = computed(() => flags.value.readonly)
    const listed = {
      source: computed(() => getTransferItems(control.state.value, 'source')),
      target: computed(() => getTransferItems(control.state.value, 'target')),
    }
    const selection = {
      source: computed(() => control.state.value.source.selection), target: computed(() => control.state.value.target.selection),
    }
    const state = computed<TransferRootSlotProps>(() => ({
      nodes: control.state.value.nodes, sourceItems: listed.source.value.ids, targetItems: listed.target.value.ids,
      sourceValue: selection.source.value.selected, targetValue: selection.target.value.selected,
      sourceHighlightedValue: control.state.value.source.cursor.current, targetHighlightedValue: control.state.value.target.cursor.current,
      disabled: disabled.value, readonly: readonly.value,
    }))
    const slot = captureCollectionSlot(() => state.value)

    const reset = useNextTickTask(() => {
      control.reset()
      // The browser has taken back which options are chosen, and here every option is.
      for (const option of submission.value?.options ?? []) option.selected = true
    })
    const submissionProps = useFormSubmissionProps({ element: submission, capabilities: hiddenSelectSubmissionCapabilities }, props)
    const participation = useCompositeFormControl({
      root: lists.target, validationTarget: submission,
      submissions: [{ element: submission, capabilities: hiddenSelectSubmissionCapabilities }],
      getValue: () => listed.target.value.ids,
      isValueEqual: (left, right) => Array.isArray(left) && Array.isArray(right) && sameIDs(left, right),
      reset: reset.schedule,
    })
    provideFormControlOwner()

    const move = (event: TransferMoveEvent<string>): boolean =>
      connected.current()?.handleEvent(event) ?? (connected.active.value && control.controller.handleEvent(event).ok)
    const focus = (side: TransferSide): void => { connected.current()?.focus(side) }
    const prefix = `sectile-transfer-${useHostID()}`
    provide<Context>(key, {
      slot: () => slot.value, direction, disabled, readonly, controlProps: participation.controlProps, focus, move,
      isSelected: {
        source: projectItemMembership(() => selection.source.value.selected), target: projectItemMembership(() => selection.target.value.selected),
      },
      isHighlighted: {
        source: projectActiveItem(() => state.value.sourceHighlightedValue), target: projectActiveItem(() => state.value.targetHighlightedValue),
      },
      isListed: { source: projectItemMembership(() => listed.source.value.ids), target: projectItemMembership(() => listed.target.value.ids) },
      isBarred: (id) => {
        void control.configuration.value
        return !control.controller.available(id)
      },
      canMove: (event) => {
        // What a move depends on. Where the person is in a list is no part of that.
        void [control.configuration.value, listed.source.value, listed.target.value, event.type === 'move' && selection[event.from].value]
        return connected.active.value && control.controller.canMove(event)
      },
      elementID: (side, id) => `${prefix}-${side}-${stableIDElementToken(id)}`,
      lists: {
        register: (node, side) => { lists[side].value = node },
        release: (node, side) => { if (lists[side].value === node) lists[side].value = undefined },
      },
      items: connected.registry<TransferItemAttributes<string>>(
        (connection, node, attributes) => { connection.setItemAttributes(node, attributes) },
        (connection, node, { id }) => { connection.releaseItem(node, id) },
      ),
    })

    const exposure = createExposure({
      get element() { return element.value ?? null },
      focus: (side = 'target') => { focus(side) },
      move: (from, ids) => move({ type: 'move', from, ...(ids === undefined ? {} : { ids }) }),
      moveAll: (from) => move({ type: 'move-all', from }),
    })
    expose(exposure.value)
    onBeforeUnmount(exposure.retire)

    return (): VNodeChild => {
      const root = h(Primitive, mergeProps(attrs, {
        as: props.as, asChild: props.asChild, elementRef: (node: unknown) => { element.value = resolvePresenceElement(node) },
        'data-scope': 'transfer', 'data-part': 'root',
      }), { default: () => slots.default?.(slot.live) })
      const { required } = flags.value
      if (!participation.participating && props.name === undefined && props.form === undefined && !required) return root
      return withSubmission(root, h('select', {
        ref: submission, ...submissionProps.value, required, disabled: disabled.value,
        multiple: true, tabindex: -1, 'aria-hidden': 'true', style: visuallyHiddenInputStyle,
      }, listed.target.value.ids.map((id) => h('option', { key: id, value: id, selected: true }, id))))
    }
  },
})

type RootProps<ID extends string, Node extends TransferNode<ID>> =
  TransferRootProps<ID, Node> & PublicProps & EmitsToProps<TransferEmits<ID, Node>>
type RootInstance<ID extends string, Node extends TransferNode<ID>> = InstanceType<
  DefineSetupFnComponent<TransferRootProps<ID, Node>, TransferEmits<ID, Node>, SlotsType<TransferSlots<ID, Node>>>
> & TransferExpose<ID>
type RootConstructor = new<const ID extends string = string, Node extends TransferNode<ID> = TransferNode<ID>>(
  props: RootProps<ID, Node>,
) => Omit<RootInstance<ID, Node>, '$props'> & { readonly $props: RootProps<ID, Node> }
export const TransferRoot: RootConstructor = RootImplementation as unknown as RootConstructor

export const TransferList = /* @__PURE__ */ defineComponent({
  name: 'SectileTransferList',
  inheritAttrs: false,
  props: { ...partProps, side: { type: String as PropType<TransferSide>, required: true }, label: String },
  slots: Object as SlotsType<TransferSlots>,
  setup(props, { attrs, slots }) {
    const root = useRoot('TransferList'), element = shallowRef<HTMLElement>()
    const track = useItemElement(() => props.side, root.lists)
    provide(listKey, computed(() => props.side))
    useKeptFocus(element, () => { root.focus(props.side) })
    const setElement = (node: unknown): void => {
      element.value = resolvePresenceElement(node)
      track(node)
    }
    return (): VNodeChild => h(Primitive, mergeProps(attrs, props.side === 'target' ? root.controlProps.value : {}, {
      as: props.as, asChild: props.asChild, elementRef: setElement,
      ...getListboxRootAttributes({
        selectionMode: 'multiple', direction: root.direction.value, disabled: root.disabled.value, readOnly: root.readonly.value,
        ...(props.label === undefined ? {} : { label: props.label }),
      }),
      'aria-describedby': joinDescriptions(attrs['aria-describedby'], props.side === 'target' && root.controlProps.value['aria-describedby']),
      'data-scope': 'transfer', 'data-part': props.side,
    }), { default: () => slots.default?.(root.slot()) })
  },
})

export const TransferItem = /* @__PURE__ */ defineComponent({
  name: 'SectileTransferItem',
  inheritAttrs: false,
  props: { ...partProps, value: { type: String, required: true }, disabled: { type: null as unknown as PropType<never> } },
  slots: Object as SlotsType<{ default?: (state: TransferItemSlotProps) => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const root = useRoot('TransferItem'), side = inject<ComputedRef<TransferSide>>(listKey)
    if (side === undefined) throw new TypeError('TransferItem must be used inside TransferList.')
    const place = computed<TransferItemAttributes<string>>(() => ({ side: side.value, id: props.value }))
    const setElement = useItemElement(() => place.value, root.items)
    const listed = computed(() => root.isListed[side.value](props.value))
    const disabled = computed(() => root.disabled.value || (listed.value && root.isBarred(props.value)))
    return (): VNodeChild => {
      const { value } = props
      const state: TransferItemSlotProps = {
        value, selected: root.isSelected[side.value](value), highlighted: root.isHighlighted[side.value](value), disabled: disabled.value,
      }
      return h(Primitive, mergeProps(attrs, {
        as: props.as, asChild: props.asChild, elementRef: setElement,
        ...getListboxItemAttributes(
          { selection: { has: () => state.selected }, cursor: { current: state.highlighted ? value : null } },
          { id: value }, { elementID: root.elementID(side.value, value), disabled: state.disabled },
        ),
        hidden: !listed.value, 'data-scope': 'transfer', 'data-part': 'item', 'data-transfer-side': side.value,
      }), { default: () => slots.default?.(state) })
    }
  },
})

export const TransferMove = /* @__PURE__ */ defineComponent({
  name: 'SectileTransferMove',
  inheritAttrs: false,
  props: {
    ...partProps, as: { ...partProps.as, default: 'button' },
    from: { type: String as PropType<TransferSide>, required: true },
    disabled: { type: Boolean, default: false },
    all: { type: Boolean, default: false },
  },
  setup(props, { attrs, slots }) {
    const root = useRoot('TransferMove')
    const event = computed<TransferMoveEvent<string>>(() => ({ type: props.all ? 'move-all' : 'move', from: props.from }))
    const disabled = computed(() => props.disabled || !root.canMove(event.value))
    let element: HTMLElement | undefined
    // A button that has done all it could loses the focus when it is disabled, and the person goes on in the list.
    watch(disabled, (now) => {
      if (now && !root.disabled.value && element !== undefined && holdsFocus(element)) root.focus(props.from)
    })
    return (): VNodeChild => h(Primitive, mergeProps(attrs, {
      as: props.as, asChild: props.asChild, elementRef: (node: unknown) => { element = resolvePresenceElement(node) },
      type: props.as === 'button' ? 'button' : undefined, ...triggerDisabledAttributes(disabled.value),
      'data-scope': 'transfer', 'data-part': 'move', 'data-move': props.all ? 'all' : undefined,
      onClick: (click: MouseEvent) => { if (!click.defaultPrevented && !disabled.value) root.move(event.value) },
    }), slots)
  },
})
