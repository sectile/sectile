import {
  computed,
  defineComponent,
  h,
  inject,
  mergeProps,
  onBeforeUnmount,
  onMounted,
  provide,
  shallowRef,
  watch,
  type DefineSetupFnComponent,
  type EmitsToProps,
  type PropType,
  type PublicProps,
  type SlotsType,
  type VNodeChild,
} from 'vue'
import { replaceConnection } from '@sectile/dom/connection'
import {
  createReorder,
  getReorderItemAttributes,
  getReorderRootAttributes,
  type ReorderOrientation,
  type SequenceReorderConnection,
  type TreeReorderConnection,
  type TreeReorderOptions,
  type TreeReorderDropTarget as NativeDropTarget,
  type ReorderInteractionSnapshot,
  type ReorderInteractionChange,
} from '@sectile/dom/reorder'
import {
  createSequenceReorderState,
  createTreeReorderState,
  getSequenceReorderOrder,
  getTreeReorderHierarchy,
  applyTreeReorderEvent,
} from '@sectile/core/reorder'
import { unwrap, failResult } from '@sectile/core/result'
import type { Result } from '@sectile/core'
import type { Sequence } from '@sectile/core/sequence'
import { Primitive, type PrimitiveAs } from './primitive.js'
import { useHostActive, useHostDirection } from './host-provider.js'
import { focusedElementOf } from './internal/focus.js'
import { useNextTickTask } from './internal/scheduled-task.js'

export type TreeReorderNode<ID extends string = string> = Omit<TreeReorderOptions<ID>['nodes'][number], 'parentID'> & { readonly parentID: NoInfer<ID> | null }
/** Whether a person can select items to move them together. */
export type ReorderSelectionMode = 'none' | 'multiple'
export interface SequenceReorderRootProps<ID extends string = string> {
  readonly items: readonly ID[]
  readonly keyboardMode?: 'immediate' | 'preview'
  readonly getSourceIds?: (primaryID: NoInfer<ID>) => readonly NoInfer<ID>[] | undefined
  readonly controlled?: boolean
  readonly handleOnly?: boolean
  /** Scrolls the containers of the list, up to the page, while a dragged item is held at their edge; defaults to true. */
  readonly edgeScroll?: boolean
  readonly label?: string
  readonly roleDescription?: string
  readonly orientation?: ReorderOrientation
  /** Reading direction of a horizontal sequence; defaults to the host direction. */
  readonly direction?: 'ltr' | 'rtl'
  /**
   * `none` nests the reorder in a host that owns the roles, such as TabsList: the root and items render no role or
   * list ARIA and stay out of the Tab sequence, and keyboard moves keep focus on the handle. Pair it with `handleOnly`.
   */
  readonly semantics?: 'list' | 'none'
  /**
   * CSS pixels a press travels along the axis before a drag starts; until then a still press stays a native click. A
   * touch or pen press that first travels across the axis scrolls instead.
   */
  readonly activationDistance?: number
  readonly disabled?: boolean
  readonly as?: PrimitiveAs
  readonly asChild?: boolean
  /**
   * `multiple` lets Ctrl/Meta+press and Shift+Space select items that then move together with the item a move starts
   * from. Defaults to `none`.
   */
  readonly selectionMode?: ReorderSelectionMode
  /** The selected items, for `v-model:selected`; a selection only applies with the `multiple` mode. */
  readonly selected?: readonly NoInfer<ID>[]
  readonly defaultSelected?: readonly NoInfer<ID>[]
}
/** `Node` is the record of the application; a moved record keeps every field and changes only its `parentID`. */
export interface TreeReorderRootProps<ID extends string = string, Node extends TreeReorderNode<ID> = TreeReorderNode<ID>> {
  readonly nodes: readonly (Node & TreeReorderNode<ID>)[]
  readonly keyboardMode?: 'immediate' | 'preview'
  readonly getSourceIds?: (primaryID: NoInfer<ID>) => readonly NoInfer<ID>[] | undefined
  readonly controlled?: boolean
  readonly handleOnly?: boolean
  /** Scrolls the containers of the tree, up to the page, while a dragged item is held at their edge; defaults to true. */
  readonly edgeScroll?: boolean
  readonly label?: string
  readonly roleDescription?: string
  readonly orientation?: ReorderOrientation
  readonly disabled?: boolean
  readonly readonly?: boolean
  readonly layout?: 'tree' | 'columns'
  readonly direction?: 'ltr' | 'rtl'
  readonly policies?: TreeReorderOptions<NoInfer<ID>>['policies']
  readonly as?: PrimitiveAs
  readonly asChild?: boolean
  /**
   * `multiple` lets Ctrl/Meta+press and Shift+Space select items that then move together with the item a move starts
   * from. Defaults to `none`.
   */
  readonly selectionMode?: ReorderSelectionMode
  /** The selected items, for `v-model:selected`; a selection only applies with the `multiple` mode. */
  readonly selected?: readonly NoInfer<ID>[]
  readonly defaultSelected?: readonly NoInfer<ID>[]
}
export interface ReorderRootSlotProps<ID extends string = string> {
  readonly items: readonly ID[]
  readonly disabled: boolean
  readonly interaction: ReorderInteractionSnapshot<ID>
  getPreviewState: SequenceReorderConnection<ID>['getPreviewState']
  cancelInteraction(): void
  refreshDropTarget(): void
}
export interface TreeReorderRootSlotProps<ID extends string = string, Node extends TreeReorderNode<ID> = TreeReorderNode<ID>> {
  readonly nodes: readonly Node[]
  readonly disabled: boolean
  readonly readonly: boolean
  readonly interaction: ReorderInteractionSnapshot<ID>
  getPreviewState: TreeReorderConnection<ID, Node>['getPreviewState']
  cancelInteraction(): void
  refreshDropTarget(): void
  getChildren(parentID: NoInfer<ID> | null): readonly ID[]
  getParent(id: NoInfer<ID>): ID | null
  canMove(id: NoInfer<ID>, target: TreeReorderTarget<NoInfer<ID>>): boolean
}
export interface ReorderItemSlotProps<ID extends string = string> {
  readonly value: ID
  readonly position: number
  readonly level: number
  readonly setSize: number
  readonly disabled: boolean
  /** Whether the item keeps its place. */
  readonly fixed: boolean
  /** Whether the item is in the root's `multiple` selection. */
  readonly selected: boolean
  /** Whether the item can join or leave the selection: the root takes one and neither is disabled. */
  readonly selectable: boolean
  /** Adds the item to the selection or removes it, as the selection gestures do; for an item's own checkbox. */
  toggleSelected(): void
}
export interface ReorderItemProps<ID extends string = string> {
  readonly value: ID
  /** Makes the item unavailable: it cannot start a move or be selected, and its content is announced as disabled. */
  readonly disabled?: boolean
  /**
   * Keeps the item in place: it cannot start a pointer or keyboard move and does not travel with a selection. Its
   * content stays in use, and other items may move past it.
   */
  readonly fixed?: boolean
  readonly as?: PrimitiveAs
  readonly asChild?: boolean
}
export type SequenceReorderRootEmits<ID extends string = string> = { 'update:items': [items: readonly NoInfer<ID>[]]; 'update:selected': [selected: readonly NoInfer<ID>[]]; 'interaction-change': [change: ReorderInteractionChange<NoInfer<ID>>] }
export type TreeReorderRootEmits<ID extends string = string, Node extends TreeReorderNode<ID> = TreeReorderNode<ID>> = { 'update:nodes': [nodes: readonly NoInfer<Node>[]];'update:selected': [selected: readonly NoInfer<ID>[]]; 'interaction-change': [change: ReorderInteractionChange<NoInfer<ID>>] }
export type { ReorderInteractionSnapshot, ReorderInteractionChange } from '@sectile/dom/reorder'
export interface SequenceReorderRootSlots<ID extends string = string> { default?: (state: ReorderRootSlotProps<ID>) => VNodeChild }
export interface TreeReorderRootSlots<ID extends string = string, Node extends TreeReorderNode<ID> = TreeReorderNode<ID>> { default?: (state: TreeReorderRootSlotProps<ID, Node>) => VNodeChild }
export type TreeReorderTarget<ID extends string = string> = NativeDropTarget<ID>
export interface TreeReorderExpose<ID extends string = string> {
  readonly element: HTMLElement | null
  move(id: NoInfer<ID>, target: TreeReorderTarget<NoInfer<ID>>): boolean
  canMove(id: NoInfer<ID>, target: TreeReorderTarget<NoInfer<ID>>): boolean
  focus(id?: NoInfer<ID>): void
}
/** A `TreeReorderTarget` as attributes of a template. */
export interface TreeReorderDropTargetProps<ID extends string = string> {
  readonly parentId: NativeDropTarget<ID>['parentID']; readonly beforeId?: NativeDropTarget<ID>['beforeID']
  readonly label?: string; readonly as?: PrimitiveAs; readonly asChild?: boolean
}

export interface ReorderHandleProps {
  readonly label: string
  readonly disabled?: boolean
  readonly as?: PrimitiveAs
  readonly asChild?: boolean
}

interface ReorderContext {
  position(id: string): number
  level(id: string): number
  size(id: string): number
  disabled(): boolean
  /** Whether the host is active, so the native connection projects item keyboard entry. */
  active(): boolean
  /** Whether the host owns the roles, so items render no list ARIA. */
  presentational?(): boolean
  /** Whether the item is in the `multiple` selection. */
  selected(id: string): boolean
  /** Whether the root takes a `multiple` selection. */
  multiple(): boolean
  toggle(id: string): void
  register(element: HTMLElement, id: string): void
  unregister(element: HTMLElement, id: string): void
}
interface TreeContext extends ReorderContext {
  columns(): boolean
  /** The tree layout's single Tab stop. */
  tabStop(): string | null
  getChildren(parentID: string | null): readonly string[]
  getParent(id: string): string | null
  registerTarget(element: HTMLElement, target: NativeDropTarget<string>): void
  unregisterTarget(element: HTMLElement): void
}
const emptyItems: readonly string[] = /* @__PURE__ */ Object.freeze([])
const idleInteraction: ReorderInteractionSnapshot<string> = /* @__PURE__ */ Object.freeze({ sourceID: null, input: null, target: null, allowed: false, clientPoint: null })
function previewPort<State>(source: { getPreviewState(): Result<State>; cancelInteraction(): void; refreshDropTarget(): void }) {
  let port: typeof source | undefined = source
  return { value: {
    getPreviewState: (): Result<State> => port?.getPreviewState() ?? failResult('resource-rejection', 'connection-destroyed', 'Reorder component is unmounted.'),
    cancelInteraction: (): void => { port?.cancelInteraction() }, refreshDropTarget: (): void => { port?.refreshDropTarget() },
  }, retire: (): void => { port = undefined } }
}
function treeContextPort(source: TreeContext) {
  let port: TreeContext | undefined = source
  const value: TreeContext = { position: id => port?.position(id) ?? 0, level: id => port?.level(id) ?? 0, size: id => port?.size(id) ?? 0,
    disabled: () => port?.disabled() ?? true, active: () => port?.active() ?? false, columns: () => port?.columns() ?? false,
    tabStop: () => port?.tabStop() ?? null, selected: id => port?.selected(id) ?? false, multiple: () => port?.multiple() ?? false,
    toggle: id => port?.toggle(id),
    getChildren: parent => port?.getChildren(parent) ?? emptyItems, getParent: id => port?.getParent(id) ?? null,
    register: (element,id) => port?.register(element,id), unregister: (element,id) => port?.unregister(element,id),
    registerTarget: (element,target) => port?.registerTarget(element,target), unregisterTarget: element => port?.unregisterTarget(element) }
  return { value, retire: (): void => { port = undefined } }
}
const selectionProps = {
  selectionMode: { type: String as PropType<ReorderSelectionMode>, default: 'none' },
  selected: { type: Array as PropType<readonly string[]>, default: undefined },
  defaultSelected: { type: Array as PropType<readonly string[]>, default: (): readonly string[] => emptyItems },
}
/**
 * The move selection: the DOM owner reports toggles, and a move from a selected item carries the selection. An item
 * that leaves the order leaves the selection, which its owner hears; one that has not come yet stays in it.
 */
function useMoveSelection(
  props: { readonly selectionMode: ReorderSelectionMode; readonly selected: readonly string[] | undefined; readonly defaultSelected: readonly string[] },
  { order, emit }: { readonly order: () => Sequence<string>; readonly emit: (selected: readonly string[]) => void },
) {
  const own = shallowRef(props.defaultSelected)
  const current = computed(() => props.selected ?? own.value)
  const members = computed(() => new Set(current.value))
  const select = (next: readonly string[]): void => {
    if (props.selected === undefined) own.value = next
    emit(next)
  }
  watch(order, (next, previous) => {
    const kept = current.value.filter(id => next.contains(id) || !previous.contains(id))
    if (kept.length !== current.value.length) select(kept)
  })
  const multiple = (): boolean => props.selectionMode === 'multiple'
  return {
    multiple,
    selected: (id: string): boolean => multiple() && members.value.has(id),
    toggle: (id: string): void => {
      if (multiple()) select(members.value.has(id) ? current.value.filter(entry => entry !== id) : [...current.value, id])
    },
    sources: (primary: string): readonly string[] | undefined =>
      multiple() && members.value.has(primary) ? current.value : undefined,
  }
}
function itemSelection(root: ReorderContext, props: { readonly value: string; readonly disabled: boolean }) {
  const selectable = (): boolean => root.multiple() && !props.disabled && !root.disabled()
  const toggleSelected = (): void => { if (selectable()) root.toggle(props.value) }
  return (): Pick<ReorderItemSlotProps, 'selectable' | 'toggleSelected'> => ({ selectable: selectable(), toggleSelected })
}
function treeExposure(source: TreeReorderExpose) {
  let port: TreeReorderExpose | undefined = source
  const value: TreeReorderExpose = { get element() { return port?.element ?? null }, move: (id,target) => port?.move(id,target) ?? false,
    canMove: (id,target) => port?.canMove(id,target) ?? false, focus: id => port?.focus(id) }
  return { value, retire: (): void => { port = undefined } }
}

const sequenceKey = /* @__PURE__ */ Symbol('SectileSequenceReorderRoot')
const treeKey = /* @__PURE__ */ Symbol('SectileTreeReorderRoot')
/** Whether the item around a handle keeps its place. */
const fixedItemKey = /* @__PURE__ */ Symbol('SectileReorderFixedItem')

const rootProps = {
  keyboardMode: { type: String as PropType<'immediate' | 'preview'>, default: 'immediate' },
  getSourceIds: { type: Function as PropType<(primaryID: string) => readonly string[] | undefined>, default: undefined },
  handleOnly: { type: Boolean, default: false },
  edgeScroll: { type: Boolean, default: true },
  label: { type: String, default: undefined },
  roleDescription: { type: String, default: undefined },
  controlled: { type: Boolean, default: false },
  orientation: { type: String as PropType<ReorderOrientation>, default: 'vertical' },
  disabled: { type: Boolean, default: false },
  as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'div' },
  asChild: { type: Boolean, default: false },
}

const SequenceRootImplementation = /* @__PURE__ */ defineComponent({
  name: 'SectileSequenceReorderRoot',
  inheritAttrs: false,
  props: /* @__PURE__ */ Object.assign({}, rootProps, {
    items: { type: Array as PropType<readonly string[]>, required: true as const },
    direction: { type: String as PropType<'ltr' | 'rtl'>, default: undefined },
    semantics: { type: String as PropType<'list' | 'none'>, default: 'list' },
    activationDistance: { type: Number, default: 0 },
  }, selectionProps),
  emits: { 'update:items': (_items: readonly string[]): boolean => true, 'update:selected': (_selected: readonly string[]): boolean => true, 'interaction-change': (_change: ReorderInteractionChange<string>): boolean => true },
  slots: Object as SlotsType<{ default: (props: ReorderRootSlotProps) => VNodeChild }>,
  setup(props, { attrs, emit, slots }) {
    const root = shallowRef<HTMLElement>()
    const connection = shallowRef<SequenceReorderConnection<string>>()
    const current = shallowRef(createSequenceReorderState(props.items))
    const interaction = shallowRef(idleInteraction)
    const active = useHostActive()
    const preview = previewPort({ getPreviewState: () => connection.value?.getPreviewState() ?? { ok: true, value: current.value },
      cancelInteraction: () => connection.value?.cancelInteraction(), refreshDropTarget: () => connection.value?.refreshDropTarget() })
    const registrations = new Map<string, HTMLElement>()
    const inheritedDirection = useHostDirection()
    const direction = computed(() => props.direction ?? inheritedDirection.value)
    const selection = useMoveSelection(props, { order: () => getSequenceReorderOrder(current.value), emit: value => emit('update:selected', value) })
    const connect = (): void => replaceConnection(() => {
      connection.value?.disconnect()
      connection.value = undefined; interaction.value = idleInteraction
      if (root.value === undefined || !active.value) return
      connection.value = createReorder({
        direction: direction.value,
        root: root.value,
        ids: props.controlled ? props.items : current.value.ids,
        keyboardMode: props.keyboardMode,
        getSourceIDs: id => props.getSourceIds?.(id) ?? selection.sources(id),
        ...(selection.multiple() ? { onSelectionToggle: selection.toggle } : {}),
        controlled: props.controlled,
        handleOnly: props.handleOnly,
        edgeScroll: props.edgeScroll,
        ...reorderLabelOptions(props, attrs),
        orientation: props.orientation,
        semantics: props.semantics,
        activationDistance: props.activationDistance,
        disabled: props.disabled,
        onOrderChange: (items) => {
          if (!props.controlled) current.value = connection.value!.getSnapshot().state
          emit('update:items', items)
        },
        onInteractionChange: change => emit('interaction-change', change),
        onUpdate: () => { if (connection.value) { current.value = connection.value.getSnapshot().state; interaction.value = connection.value.getInteractionSnapshot() } },
      })
      for (const [id, element] of registrations) connection.value.setItemAttributes(element, id)
      current.value = connection.value.getSnapshot().state
    })
    const items = computed(() => current.value.ids)
    provide<ReorderContext>(sequenceKey, {
      position: (id) => (getSequenceReorderOrder(current.value).indexOf(id) ?? -1) + 1,
      level: () => 1,
      size: () => current.value.ids.length,
      disabled: () => props.disabled,
      active: () => active.value,
      presentational: () => props.semantics === 'none',
      selected: selection.selected,
      multiple: selection.multiple,
      toggle: selection.toggle,
      register: (element, id) => {
        registrations.set(id, element)
        connection.value?.setItemAttributes(element, id)
      },
      unregister: (element, id) => {
        if (registrations.get(id) === element) registrations.delete(id)
        connection.value?.removeItem(element)
      },
    })
    onMounted(connect)
    onBeforeUnmount(() => { preview.retire(); const previous = connection.value; connection.value = undefined
      try { previous?.disconnect() } finally { root.value = undefined; registrations.clear() } })
    watch([active, () => props.keyboardMode, () => props.orientation, () => props.disabled, () => props.controlled, () => props.handleOnly, () => props.edgeScroll, () => props.label, () => props.roleDescription, direction, () => props.semantics, () => props.activationDistance, selection.multiple], connect)
    watch(() => props.items, (items) => {
      current.value = connection.value === undefined
        ? createSequenceReorderState(items)
        : unwrap(connection.value.syncOrder(items)).state
    })
    return (): VNodeChild => h(Primitive, mergeProps(attrs, {
      as: props.as,
      asChild: props.asChild,
      elementRef: (element: unknown) => { root.value = element instanceof HTMLElement ? element : undefined },
      'data-scope': 'sequence-reorder',
      'data-part': 'root',
      ...(props.semantics === 'none' ? {} : {
        role: 'list',
        ...getReorderRootAttributes({ ...reorderLabelOptions(props, attrs), disabled: props.disabled }),
      }),
      'data-orientation': props.orientation,
      dir: direction.value,
    }), { default: () => slots['default']?.({ items: items.value, disabled: props.disabled, interaction: interaction.value,
      ...preview.value }) })
  },
})

export const SequenceReorderItem = /* @__PURE__ */ defineComponent({
  name: 'SectileSequenceReorderItem',
  inheritAttrs: false,
  props: {
    value: { type: String, required: true },
    disabled: { type: Boolean, default: false },
    fixed: { type: Boolean, default: false },
    as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'div' },
    asChild: { type: Boolean, default: false },
  },
  slots: Object as SlotsType<{ default: (props: ReorderItemSlotProps) => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const root = useSequenceContext('SequenceReorderItem')
    const elementRef = useReorderItemRef(root, props)
    const position = computed(() => root.position(props.value))
    const selected = computed(() => root.selected(props.value))
    const selection = itemSelection(root, props)
    return (): VNodeChild => h(Primitive, mergeProps(attrs, {
      as: props.as,
      asChild: props.asChild,
      elementRef,
      'data-scope': 'sequence-reorder',
      'data-part': 'item',
      'data-value': props.value,
      ...(root.presentational?.() ? {} : {
        role: 'listitem',
        'aria-posinset': position.value || undefined,
        'aria-setsize': root.size(props.value),
        ...(root.active() ? getReorderItemAttributes({ ...authoredTabIndex(attrs), fixed: props.fixed }) : {}),
      }),
      // A list item has no ARIA selected state, so a sequence selection is presentation data.
      'data-selected': selected.value ? '' : undefined,
      ...heldItemAttributes(props),
    }), { default: () => slots['default']?.({ value: props.value, position: position.value, level: 1, setSize: root.size(props.value),
      disabled: props.disabled, fixed: props.fixed, selected: selected.value, ...selection() }) })
  },
})

type SequenceProps<ID extends string> = SequenceReorderRootProps<ID> & PublicProps & EmitsToProps<SequenceReorderRootEmits<ID>>
type SequenceInstance<ID extends string> = InstanceType<DefineSetupFnComponent<SequenceReorderRootProps<ID>, SequenceReorderRootEmits<ID>, SlotsType<SequenceReorderRootSlots<ID>>>>
export const SequenceReorderRoot: new<const ID extends string = string>(props: SequenceProps<ID>) => Omit<SequenceInstance<ID>, '$props'> & { readonly $props: SequenceProps<ID> } = SequenceRootImplementation as unknown as new<const ID extends string = string>(props: SequenceProps<ID>) => Omit<SequenceInstance<ID>, '$props'> & { readonly $props: SequenceProps<ID> }

const TreeRootImplementation = /* @__PURE__ */ defineComponent({
  name: 'SectileTreeReorderRoot',
  inheritAttrs: false,
  props: /* @__PURE__ */ Object.assign({}, rootProps, {
    nodes: { type: Array as PropType<readonly TreeReorderNode[]>, required: true as const },
    readonly: { type: Boolean, default: false },
    layout: { type: String as PropType<'tree' | 'columns'>, default: 'tree' },
    direction: { type: String as PropType<'ltr' | 'rtl'>, default: undefined },
    policies: { type: Object as PropType<TreeReorderOptions<string>['policies']>, default: undefined },
  }, selectionProps),
  emits: { 'update:nodes': (_nodes: readonly TreeReorderNode[]): boolean => true, 'update:selected': (_selected: readonly string[]): boolean => true, 'interaction-change': (_change: ReorderInteractionChange<string>): boolean => true },
  slots: Object as SlotsType<{ default: (props: TreeReorderRootSlotProps) => VNodeChild }>,
  setup(props, { attrs, emit, slots, expose }) {
    const root = shallowRef<HTMLElement>()
    const connection = shallowRef<TreeReorderConnection<string>>()
    const current = shallowRef(createTreeReorderState(props.nodes, props.layout === 'columns' ? { maxDepth: 1 } : undefined))
    const interaction = shallowRef(idleInteraction)
    const tabStop = shallowRef<string | null>(null)
    const preview = previewPort({ getPreviewState: () => connection.value?.getPreviewState() ?? { ok: true, value: current.value },
      cancelInteraction: () => connection.value?.cancelInteraction(), refreshDropTarget: () => connection.value?.refreshDropTarget() })
    const registrations = new Map<string, HTMLElement>()
    const targets = new Map<HTMLElement, NativeDropTarget<string>>()
    const active = useHostActive(), inheritedDirection = useHostDirection()
    const direction = computed(() => props.direction ?? inheritedDirection.value)
    const selection = useMoveSelection(props, { order: () => getTreeReorderHierarchy(current.value).preorder(), emit: value => { if (alive) emit('update:selected', value) } })
    let alive = true, mounted = false, generation = 0
    let connectedElement: HTMLElement | undefined
    let pendingFocus: {
      id: string; previous: HTMLElement; handle: number
      order?: { parent: string | null; index: number | null }
    } | undefined
    const repairFocus = useNextTickTask(() => {
      const pending = pendingFocus; pendingFocus = undefined
      if (!alive || !active.value || !pending || !root.value) return
      const focused = focusedElementOf(root.value)
      if (focused !== root.value.ownerDocument.body && focused !== null && !pending.previous.contains(focused)) return
      const replacement = registrations.get(pending.id)
      const tree = getTreeReorderHierarchy(current.value)
      if (!replacement || !root.value.contains(replacement) || !tree.has(pending.id)) {
        if (pending.order === undefined && props.layout === 'columns') root.value.focus()
        return
      }
      if (pending.order !== undefined) {
        if (replacement === pending.previous) return
        const parent = tree.parentOf(pending.id)
        const index = (parent === null ? tree.roots : tree.childrenOf(parent))?.indexOf(pending.id)
        if (parent === pending.order.parent && index === pending.order.index) return
      }
      const handle = pending.handle < 0 ? undefined : reorderHandles(replacement)[pending.handle]
      if (handle) {
        handle.focus({ preventScroll: true })
        if (focusedElementOf(replacement) !== focused) return
      }
      replacement.focus({ preventScroll: true })
    })
    const retire = (): void => {
      // A move that this breaks off still tells its owner so, and then nothing of the connection counts any more.
      try { connection.value?.disconnect() }
      finally {
        generation += 1
        pendingFocus = undefined; repairFocus.cancel()
        connection.value = undefined; connectedElement = undefined
        interaction.value = idleInteraction
      }
    }
    const validTarget = (target: NativeDropTarget<string>): boolean => applyTreeReorderEvent(current.value, {
      type: 'move-nodes', ids: [], parentID: target.parentID, beforeID: target.beforeID ?? null,
    }).ok
    const projectTargets = (): void => {
      const native = connection.value
      if (!native) return
      for (const [element, target] of targets) {
        if (!alive || connection.value !== native) break
        if (validTarget(target)) native.setDropTarget(element, target)
        else native.removeDropTarget(element)
      }
    }
    // Rules are read as the owner holds them now: one that renders inline rules while an item moves keeps the move.
    const livePolicies = (): NonNullable<TreeReorderOptions<string>['policies']> => ({
      ...props.policies,
      ...(typeof props.policies?.canMove === 'function' ? { canMove: move => props.policies?.canMove?.(move) === true } : {}),
      ...(typeof props.policies?.capacity === 'function' ? { capacity: parentID => props.policies?.capacity?.(parentID) } : {}),
    })
    const connect = (force = false): void => replaceConnection(() => {
      if (!force && connection.value && connectedElement === root.value && active.value) return
      retire()
      if (!alive || !mounted || !active.value || !root.value) return
      const expected = generation
      const isCurrent = (): boolean => alive && expected === generation
      try {
        const native = createReorder({
          root: root.value,
          nodes: props.controlled ? props.nodes : current.value.nodes,
          controlled: props.controlled, handleOnly: props.handleOnly, edgeScroll: props.edgeScroll,
          keyboardMode: props.keyboardMode,
          getSourceIDs: id => props.getSourceIds?.(id) ?? selection.sources(id),
          ...(selection.multiple() ? { onSelectionToggle: (id: string) => { if (isCurrent()) selection.toggle(id) } } : {}),
          ...reorderLabelOptions(props, attrs),
          orientation: props.orientation, disabled: props.disabled,
          readOnly: props.readonly, layout: props.layout, direction: direction.value,
          ...(props.policies === undefined ? {} : { policies: livePolicies() }),
          onOrderChange: (nodes) => {
            if (!isCurrent()) return
            if (connection.value) current.value = connection.value.getSnapshot().state
            emit('update:nodes', nodes)
          },
          onKeyboardFocus: (id, previous, origin, state) => {
            if (!isCurrent()) return
            const handle = reorderHandles(previous).findIndex(candidate => candidate.contains(origin))
            const tree = getTreeReorderHierarchy(state)
            const parent = tree.parentOf(id)
            const index = (parent === null ? tree.roots : tree.childrenOf(parent))?.indexOf(id) ?? null
            pendingFocus = { id, previous, handle, order: { parent, index } }
            repairFocus.schedule()
          },
          onInteractionChange: change => { if (isCurrent()) emit('interaction-change', change) },
          onUpdate: () => {
            if (!isCurrent() || !connection.value) return
            current.value = connection.value.getSnapshot().state; interaction.value = connection.value.getInteractionSnapshot()
            tabStop.value = connection.value.getTabStop()
          },
        })
        if (!isCurrent()) { native.disconnect(); return }
        connection.value = native; connectedElement = root.value
        current.value = native.getSnapshot().state
        for (const [id, element] of registrations) {
          if (!isCurrent()) break
          native.setItemAttributes(element, id)
        }
        if (isCurrent()) tabStop.value = native.getTabStop()
        if (isCurrent()) projectTargets()
      } catch (error) {
        try { retire() } catch { /* Preserve the acquisition failure. */ }
        throw error
      }
    })
    const nodes = computed(() => current.value.nodes)
    const context = treeContextPort({
      position: (id) => {
        const tree = getTreeReorderHierarchy(current.value)
        if (!tree.has(id)) return 0
        const parentID = tree.parentOf(id)
        const siblings = parentID === null ? tree.roots : tree.childrenOf(parentID)!
        return siblings.indexOf(id)! + 1
      },
      level: (id) => (getTreeReorderHierarchy(current.value).depthOf(id) ?? -1) + 1,
      size: (id) => {
        const tree = getTreeReorderHierarchy(current.value)
        if (!tree.has(id)) return 0
        const parentID = tree.parentOf(id)
        return (parentID === null ? tree.roots : tree.childrenOf(parentID)!).size
      },
      disabled: () => props.disabled || props.readonly,
      active: () => active.value,
      columns: () => props.layout === 'columns',
      selected: selection.selected,
      multiple: selection.multiple,
      toggle: (id) => { if (alive) selection.toggle(id) },
      // Before the connection registers items (including SSR), the first node in tree order is the Tab stop.
      tabStop: () => props.layout === 'columns' ? null
        : connection.value ? tabStop.value : getTreeReorderHierarchy(current.value).preorder().at(0),
      getChildren: (parentID) => {
        const tree = getTreeReorderHierarchy(current.value)
        return (parentID === null ? tree.roots : tree.childrenOf(parentID))?.ids ?? emptyItems
      },
      getParent: (id) => getTreeReorderHierarchy(current.value).parentOf(id) ?? null,
      register: (element, id) => {
        if (!alive) return
        registrations.set(id, element)
        connection.value?.setItemAttributes(element, id)
      },
      unregister: (element, id) => {
        if (!alive) return
        const focused = focusedElementOf(element)
        if (pendingFocus?.order === undefined && active.value && focused !== null && element.contains(focused)) {
          const handle = props.layout === 'columns' ? reorderHandles(element).findIndex(candidate => candidate.contains(focused)) : -1
          pendingFocus = { id, previous: element, handle }; repairFocus.schedule()
        }
        if (registrations.get(id) === element) registrations.delete(id)
        connection.value?.removeItem(element)
      },
      registerTarget: (element, target) => {
        if (!alive) return
        const position = { parentID: target.parentID, ...(target.beforeID === undefined ? {} : { beforeID: target.beforeID }) }
        if (!alive) return
        targets.set(element, position)
        if (validTarget(position)) connection.value?.setDropTarget(element, position)
        else connection.value?.removeDropTarget(element)
      },
      unregisterTarget: (element) => {
        if (!alive) return
        targets.delete(element); connection.value?.removeDropTarget(element)
      },
    })
    provide<TreeContext>(treeKey, context.value)
    const canReorder = (): boolean => alive && active.value && !props.disabled && !props.readonly
    const exposure = treeExposure({
      get element() { return root.value ?? null },
      move: (id, target) => canReorder() && (connection.value?.handleEvent({ type: 'move-node', id, parentID: target.parentID, beforeID: target.beforeID ?? null }) ?? false),
      canMove: (id, target) => canReorder() && (connection.value?.canMove(id, target) ?? false),
      focus: (id) => {
        if (!alive || !active.value) return
        const element = id === undefined ? root.value : registrations.get(id)
        if (element && root.value?.contains(element)) element.focus()
      },
    })
    expose(exposure.value)
    onMounted(() => { mounted = true; connect() })
    onBeforeUnmount(() => {
      preview.retire()
      try { retire() }
      finally {
        alive = false; exposure.retire(); context.retire()
        registrations.clear(); targets.clear(); root.value = undefined
      }
    })
    watch(root, () => connect(), { flush: 'post' })
    watch(active, () => {
      pendingFocus = undefined; repairFocus.cancel(); connect()
    }, { flush: 'post' })
    watch([() => props.keyboardMode, () => props.orientation, () => props.disabled, () => props.readonly, () => props.controlled, () => props.handleOnly, () => props.edgeScroll,
      () => props.label, () => props.roleDescription, () => props.layout, () => typeof props.policies?.canMove, () => typeof props.policies?.capacity,
      direction, selection.multiple],
    () => connect(true), { flush: 'post' })
    watch(() => props.nodes, (nodes) => {
      const tree = getTreeReorderHierarchy(current.value)
      current.value = connection.value === undefined
        ? createTreeReorderState(nodes, props.layout === 'columns' ? { maxDepth: 1 } : undefined)
        : unwrap(connection.value.syncOrder(nodes)).state
      // Targets that are set again end the drag over them, and other records in the same places move no target.
      if (getTreeReorderHierarchy(current.value) !== tree) projectTargets()
    })
    return (): VNodeChild => h(Primitive, mergeProps(attrs, {
      as: props.as,
      asChild: props.asChild,
      elementRef: (element: unknown) => { root.value = typeof HTMLElement !== 'undefined' && element instanceof HTMLElement ? element : undefined },
      role: props.layout === 'columns' ? attrs['role'] ?? 'group' : 'tree',
      'aria-multiselectable': props.layout === 'tree' && selection.multiple() ? 'true' : undefined,
      tabindex: props.layout === 'columns' ? -1 : undefined,
      dir: direction.value,
      ...getReorderRootAttributes({ ...reorderLabelOptions(props, attrs), disabled: props.disabled }),
      'data-scope': 'tree-reorder',
      'data-part': 'root',
      'data-orientation': props.orientation,
      'data-layout': props.layout,
      'data-readonly': props.readonly ? '' : undefined,
    }), { default: () => slots['default']?.({ nodes: nodes.value, disabled: props.disabled, readonly: props.readonly,
      interaction: interaction.value, ...preview.value,
      getChildren: context.value.getChildren, getParent: context.value.getParent, canMove: exposure.value.canMove }) })
  },
})

type TreeProps<ID extends string, Node extends TreeReorderNode<ID>> = TreeReorderRootProps<ID, Node> & PublicProps & EmitsToProps<TreeReorderRootEmits<ID, Node>>
type TreeInstance<ID extends string, Node extends TreeReorderNode<ID>> = InstanceType<DefineSetupFnComponent<TreeReorderRootProps<ID, Node>, TreeReorderRootEmits<ID, Node>, SlotsType<TreeReorderRootSlots<ID, Node>>>> & TreeReorderExpose<ID>
type TreeConstructor = new<const ID extends string = string, Node extends TreeReorderNode<ID> = TreeReorderNode<ID>>(props: TreeProps<ID, Node>) => Omit<TreeInstance<ID, Node>, '$props'> & { readonly $props: TreeProps<ID, Node> }
export const TreeReorderRoot: TreeConstructor = TreeRootImplementation as unknown as TreeConstructor

export const TreeReorderItem = /* @__PURE__ */ defineComponent({
  name: 'SectileTreeReorderItem',
  inheritAttrs: false,
  props: {
    value: { type: String, required: true },
    disabled: { type: Boolean, default: false },
    fixed: { type: Boolean, default: false },
    as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'div' },
    asChild: { type: Boolean, default: false },
  },
  slots: Object as SlotsType<{ default: (props: ReorderItemSlotProps) => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const root = useTreeContext('TreeReorderItem')
    const elementRef = useReorderItemRef(root, props, element => {
      // A transition can retain the old element after its registration moves to another group.
      element.inert = true
      element.setAttribute('aria-hidden', 'true')
    })
    const position = computed(() => root.position(props.value))
    const level = computed(() => root.level(props.value))
    // A per-item boolean re-renders only the items whose Tab stop membership changes.
    const tabStop = computed(() => root.tabStop() === props.value)
    const selected = computed(() => root.selected(props.value))
    const multiple = (): boolean => root.multiple()
    const selection = itemSelection(root, props)
    return (): VNodeChild => {
      const columns = root.columns()
      const role = columns ? attrs['role'] ?? (level.value === 1 ? 'group' : 'listitem') : 'treeitem'
      // Columns accept only items in the current tree; tree layout projects every registered item.
      const entry = !root.active() || (columns && level.value === 0) ? {}
        : columns ? getReorderItemAttributes({ ...authoredTabIndex(attrs), columns, column: root.getParent(props.value) === null, fixed: props.fixed })
          : getReorderItemAttributes({ tabStop: tabStop.value, fixed: props.fixed })
      return h(Primitive, mergeProps(attrs, {
        as: props.as,
        asChild: props.asChild,
        elementRef,
        role,
        'data-scope': 'tree-reorder',
        'data-part': 'item',
        'data-value': props.value,
        'data-level': level.value,
        ...(role === 'group' ? {} : {
          'aria-level': level.value || undefined,
          'aria-posinset': position.value || undefined,
          'aria-setsize': root.size(props.value),
        }),
        // A multiselectable tree states selection on every item; other roles carry it as data only.
        ...(role === 'treeitem' && multiple() ? { 'aria-selected': String(selected.value) } : {}),
        'data-selected': selected.value ? '' : undefined,
        ...entry,
        ...heldItemAttributes(props),
      }), { default: () => slots['default']?.({ value: props.value, position: position.value, level: level.value, setSize: root.size(props.value),
        disabled: props.disabled, fixed: props.fixed, selected: selected.value, ...selection() }) })
    }
  },
})

/** The DOM reorder starts no move from an item marked `aria-disabled="true"` or `data-sectile-reorder-fixed`. */
function heldItemAttributes(props: { readonly disabled: boolean; readonly fixed: boolean }): Readonly<Record<string, string>> {
  return { ...(props.disabled ? { 'aria-disabled': 'true', 'data-disabled': '' } : {}),
    ...(props.fixed ? { 'data-sectile-reorder-fixed': '' } : {}) }
}
/** The DOM connection preserves an authored non-negative tab index on items. */
function authoredTabIndex(attrs: Readonly<Record<string, unknown>>): { readonly tabIndex?: number } {
  const value = attrs['tabindex']
  const tabIndex = typeof value === 'number' ? value : typeof value === 'string' && value.trim() !== '' ? Number(value) : Number.NaN
  return Number.isInteger(tabIndex) ? { tabIndex } : {}
}

function reorderLabelOptions(
  props: { readonly label: string | undefined; readonly roleDescription: string | undefined },
  attrs: Readonly<Record<string, unknown>>,
): Pick<TreeReorderOptions<string>, 'label' | 'roleDescription'> {
  const label = props.label ?? attrs['aria-label']
  const roleDescription = props.roleDescription ?? attrs['aria-roledescription']
  return { ...(typeof label === 'string' ? { label } : {}),
    ...(typeof roleDescription === 'string' ? { roleDescription } : {}) }
}

function useReorderItemRef(
  root: Pick<ReorderContext, 'register' | 'unregister'>,
  props: { readonly value: string; readonly fixed: boolean },
  exit?: (element: HTMLElement) => void,
): (element: unknown) => void {
  provide(fixedItemKey, () => props.fixed)
  let current: HTMLElement | undefined
  let registeredID: string | undefined
  const release = (): void => {
    if (current !== undefined && registeredID !== undefined) root.unregister(current, registeredID)
    current = undefined
    registeredID = undefined
  }
  onBeforeUnmount(() => {
    const previous = current
    release()
    if (previous) exit?.(previous)
  })
  watch(() => props.value, () => {
    if (current === undefined) return
    root.unregister(current, registeredID!)
    registeredID = props.value
    root.register(current, registeredID)
  })
  // The connection projects the move shortcuts of the element as it is marked now.
  watch(() => props.fixed, () => { if (current !== undefined) root.register(current, registeredID!) }, { flush: 'post' })
  return (element) => {
    const next = element instanceof HTMLElement ? element : undefined
    if (next === current) return
    release()
    current = next
    if (current !== undefined) {
      registeredID = props.value
      root.register(current, registeredID)
    }
  }
}

function useSequenceContext(part: string): ReorderContext {
  const context = inject<ReorderContext>(sequenceKey)
  if (context === undefined) throw new TypeError(`${part} must be used inside SequenceReorderRoot.`)
  return context
}
function useTreeContext(part: string): TreeContext {
  const context = inject<TreeContext>(treeKey)
  if (context === undefined) throw new TypeError(`${part} must be used inside TreeReorderRoot.`)
  return context
}

function reorderHandles(item: HTMLElement): readonly HTMLElement[] {
  const handles = [...item.querySelectorAll<HTMLElement>('[data-sectile-reorder-handle]')]
  if (item.hasAttribute('data-sectile-reorder-handle')) handles.unshift(item)
  return handles.filter(handle => handle.closest('[data-part="item"][data-scope="tree-reorder"]') === item)
}

export const TreeReorderDropTarget = /* @__PURE__ */ defineComponent({
  name: 'SectileTreeReorderDropTarget', inheritAttrs: false,
  props: {
    parentId: { type: String as PropType<string | null>, default: null },
    beforeId: { type: String as PropType<string | null>, default: undefined },
    label: { type: String, default: undefined },
    as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'div' },
    asChild: { type: Boolean, default: false },
  },
  setup(props, { attrs, slots }) {
    const root = useTreeContext('TreeReorderDropTarget')
    const defaultRole = computed(() => {
      if (!root.columns() || props.parentId === null) return 'group'
      if (props.beforeId !== undefined) return undefined
      return root.getChildren(props.parentId).length === 0 ? 'group' : 'list'
    })
    let current: HTMLElement | undefined
    const release = (): void => {
      const previous = current; current = undefined
      if (previous) root.unregisterTarget(previous)
    }
    const register = (): void => {
      if (current) root.registerTarget(current, { parentID: props.parentId,
        ...(props.beforeId === undefined ? {} : { beforeID: props.beforeId }) })
    }
    onBeforeUnmount(release)
    watch([() => props.parentId, () => props.beforeId], register, { flush: 'post' })
    const elementRef = (element: unknown): void => {
      const next = typeof HTMLElement !== 'undefined' && element instanceof HTMLElement ? element : undefined
      if (next === current) return
      release(); current = next; register()
    }
    return (): VNodeChild => h(Primitive, mergeProps({
      ...(defaultRole.value !== undefined ? { role: defaultRole.value }
        : props.label !== undefined || attrs['aria-label'] !== undefined || attrs['aria-labelledby'] !== undefined ? { role: 'group' } : {}),
    }, attrs, {
      as: props.as, asChild: props.asChild, elementRef,
      'aria-label': props.label ?? attrs['aria-label'],
      'data-scope': 'tree-reorder', 'data-part': 'drop-target',
    }), slots)
  },
})

function createReorderHandle(name: string, scope: 'sequence' | 'tree') {
  return defineComponent({
    name, inheritAttrs: false,
    props: {
      label: { type: String, required: true },
      disabled: { type: Boolean, default: false },
      as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'button' },
      asChild: { type: Boolean, default: false },
    },
    setup(props, { attrs, slots }) {
      const sequence = scope === 'sequence' ? useSequenceContext(name) : undefined
      const tree = sequence === undefined ? useTreeContext(name) : undefined
      const root = sequence ?? tree!
      const fixed = inject<(() => boolean) | undefined>(fixedItemKey, undefined)
      return (): VNodeChild => h(Primitive, mergeProps(attrs, {
        as: props.as, asChild: props.asChild,
        type: props.as === 'button' ? 'button' : undefined,
        // Tree layout keeps one Tab stop on its items; the focused item already accepts every move shortcut.
        ...(tree !== undefined && !tree.columns() ? { tabindex: -1 } : {}),
        disabled: props.disabled || root.disabled(),
        ...(props.label === undefined ? {} : { 'aria-label': props.label }),
        // The marker of its own item, so a style can tell it from a handle nested deeper in that item.
        ...(fixed?.() === true ? { 'data-sectile-reorder-fixed': '' } : { 'aria-keyshortcuts': 'Alt+ArrowUp Alt+ArrowDown Alt+ArrowLeft Alt+ArrowRight Alt+Home Alt+End' }),
        'data-sectile-reorder-handle': '',
        'data-scope': scope === 'sequence' ? 'sequence-reorder' : 'tree-reorder',
        'data-part': 'handle',
      }), slots)
    },
  })
}
export const SequenceReorderHandle = /* @__PURE__ */ createReorderHandle('SectileSequenceReorderHandle', 'sequence')
export const TreeReorderHandle = /* @__PURE__ */ createReorderHandle('SectileTreeReorderHandle', 'tree')

export type { ReorderOrientation }
