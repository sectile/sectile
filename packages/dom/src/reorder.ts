import type { Result, StableID } from '@sectile/core'
import {
  applySequenceReorderEvent,
  getTreeReorderCohort,
  applyTreeReorderEvent,
  canMoveTreeReorderNode,
  getSequenceReorderOrder,
  getSequenceReorderCohort,
  getTreeReorderHierarchy,
  stepSequenceReorder,
  stepTreeReorder,
  synchronizeTreeReorderState,
  tryCreateSequenceReorderState,
  tryCreateTreeReorderState,
  type ReorderStep,
  type SequenceReorderCommand,
  type SequenceReorderEvent,
  type SequenceReorderItemsMove,
  type SequenceReorderState,
  type TreeReorderCommand,
  type TreeReorderEvent,
  type TreeReorderNodesMove,
  type TreeReorderState,
  type TreeReorderStep,
  type TreeReorderPolicies,
} from '@sectile/core/reorder'
import { sameStableIDOrder } from '@sectile/core/identity'
import type { RevisionSnapshot } from '@sectile/core/revision'
import type { Tree, TreeNodeInput } from '@sectile/core/tree'
import type { Sequence } from '@sectile/core/sequence'
import { unwrap, failResult } from '@sectile/core/result'
import { createSemanticController, type SemanticController } from '@sectile/core/adapter-runtime'
import { elementAt } from './interaction/gesture.js'
import { setInteractionAttributes, createDOMAttributeBinding, type DOMAttributeBinding } from './interaction/interaction.attributes.js'
import { horizontalArrow, type ReadingDirection } from './interaction/keyboard.js'
import { stableIDToken } from './identity.js'
import {findDelegatedIdentity,isNativeInteractionTarget} from './identity/delegated-event.js'
import { ConnectionListeners } from './internal/connection-listeners.js'
import { DragScroll } from './internal/drag-scroll.js'
import { focusedElementOf } from './internal/focus-loss.js'
import { POINTER_FOCUS } from './internal/pointer-focus.js'

export type ReorderOrientation = 'horizontal' | 'vertical'

export interface ReorderInteractionSnapshot<ID extends StableID = StableID> {
  readonly sourceID: ID | null
  readonly sourceIDs?: readonly ID[]
  readonly input: 'pointer' | 'keyboard' | null
  readonly target: TreeReorderDropTarget<ID> | null
  readonly allowed: boolean
  readonly clientPoint: { readonly x: number; readonly y: number } | null
}
export interface ReorderInteractionChange<ID extends StableID = StableID> {
  /** `commit` proposes another order. A drop that leaves every item where it is, or is refused, is a `cancel`. */
  readonly type: 'start' | 'preview' | 'commit' | 'cancel' | 'end'
  readonly interaction: ReorderInteractionSnapshot<ID>
  /** Present on commit; controlled owners may accept the proposal later. */
  readonly accepted?: boolean
}
export interface ReorderRootAttributesOptions {
  readonly label?: string
  readonly roleDescription?: string
  readonly disabled?: boolean
}

/** Accessibility attributes the reorder connection projects on its root, for server rendering and hydration. */
export function getReorderRootAttributes(options: ReorderRootAttributesOptions = {}): Readonly<Record<string, string | undefined>> {
  return Object.freeze({
    'aria-disabled': options.disabled === true ? 'true' : undefined,
    ...(options.label === undefined ? {} : { 'aria-label': options.label }),
    'aria-roledescription': options.roleDescription ?? 'sortable',
  })
}

export interface ReorderItemAttributesOptions {
  /** Whether the item belongs to a columns-layout tree reorder. */
  readonly columns?: boolean
  /** Whether a columns-layout item is a top-level column rather than a card. */
  readonly column?: boolean
  /** The item's existing tab index; a non-negative value is preserved. */
  readonly tabIndex?: number
  /** Whether a tree-layout item is the tree's single roving Tab stop; when set, it replaces `tabIndex`. */
  readonly tabStop?: boolean
  /** Whether the item is marked `data-sectile-reorder-fixed`: it keeps its place, so it offers no move shortcuts. */
  readonly fixed?: boolean
}

/** Keyboard entry the reorder connection projects on each registered item, for server rendering and hydration. */
export function getReorderItemAttributes(options: ReorderItemAttributesOptions = {}): Readonly<Record<string, string | number>> {
  return Object.freeze({
    tabindex: options.tabStop !== undefined ? options.tabStop ? 0 : -1
      : options.tabIndex !== undefined && options.tabIndex >= 0 ? options.tabIndex : 0,
    ...(options.fixed === true ? {} : {
      'aria-keyshortcuts': options.columns !== true ? 'Alt+ArrowUp Alt+ArrowDown Alt+Home Alt+End'
        : options.column === true ? 'Alt+ArrowLeft Alt+ArrowRight Alt+Home Alt+End'
          : 'Alt+ArrowUp Alt+ArrowDown Alt+ArrowLeft Alt+ArrowRight Alt+Home Alt+End',
    }),
  })
}

/** Whether an item keeps its place while it and its controls stay in use. Read when a move starts, like a handle. */
function isFixedItem(item: HTMLElement | undefined): boolean {
  return item?.hasAttribute?.('data-sectile-reorder-fixed') === true
}

interface ReorderInteractionConnection<ID extends StableID, State> {
  getInteractionSnapshot(): ReorderInteractionSnapshot<ID>
  getPreviewState(): Result<State>
  cancelInteraction(): void
  refreshDropTarget(): void
}

interface ReorderHostOptions<ID extends StableID> {
  readonly root: HTMLElement
  readonly orientation?: ReorderOrientation
  readonly disabled?: boolean
  readonly controlled?: boolean
  readonly handleOnly?: boolean
  /**
   * Scrolls the containers of the list, up to the page, while a dragged item is held at their edge. Defaults to true;
   * `false` leaves that to the caller. The drop place follows whatever scrolls either way.
   */
  readonly edgeScroll?: boolean
  readonly label?: string
  readonly roleDescription?: string
  readonly onUpdate?: () => void
  readonly keyboardMode?: 'immediate' | 'preview'
  readonly getSourceIDs?: (primaryID: ID) => readonly ID[] | undefined
  /**
   * Requests that an item join or leave the caller's move selection, which `getSourceIDs` then reads. A primary
   * press with Ctrl or Meta on an enabled item outside its handles and native controls, or Shift+Space on a focused
   * item, asks for the toggle instead of starting a move. The connection keeps no selection of its own.
   */
  readonly onSelectionToggle?: (id: ID) => void
  readonly onInteractionChange?: (change: ReorderInteractionChange<ID>) => void
}

export interface SequenceReorderOptions<ID extends StableID = StableID>
  extends ReorderHostOptions<ID> {
  readonly ids: readonly ID[]
  /** Reading direction of a horizontal sequence: in `rtl`, the first item sits at the right edge. */
  readonly direction?: ReadingDirection
  /**
   * `none` adds reordering to a host that owns the accessibility semantics, such as a tab list: the root and items
   * project no ARIA, items stay out of the Tab sequence, and keyboard moves keep focus on the item's handle.
   * Use it with `handleOnly` and handles that the host already makes focusable. Defaults to `list`.
   */
  readonly semantics?: 'list' | 'none'
  /**
   * CSS pixels a pointer travels along the orientation axis before a drag starts; defaults to 0, which starts on
   * press. Until then the press is left to the platform, so a still press stays a native click. A touch or pen press
   * that first travels this far across the axis is released to scrolling; a mouse does not scroll by dragging, so its
   * press waits until it travels along the axis.
   */
  readonly activationDistance?: number
  /**
   * Where an item sits for choosing the drop gap, in viewport coordinates; defaults to its bounding rectangle. A host
   * that moves items while a drag is in progress returns their places before the move, so the gap the pointer
   * chooses does not depend on the movement it causes.
   */
  readonly itemRect?: (element: HTMLElement) => { readonly left: number; readonly top: number; readonly width: number; readonly height: number }
  readonly onOrderChange?: (ids: readonly ID[]) => void
}

export interface SequenceReorderConnection<ID extends StableID = StableID> extends ReorderInteractionConnection<ID, SequenceReorderState<ID>> {
  getSnapshot(): RevisionSnapshot<SequenceReorderState<ID>>
  /** Takes the order of the owner. Another order ends a move in progress. */
  syncOrder(ids: readonly ID[]): Result<RevisionSnapshot<SequenceReorderState<ID>>>
  setItemAttributes(element: HTMLElement, id: ID): void
  removeItem(element: HTMLElement): void
  handleEvent(event: SequenceReorderEvent<ID>): boolean
  disconnect(): void
}

/** `Node` is the record of the caller; a moved record keeps every field and changes only its `parentID`. */
export interface TreeReorderOptions<ID extends StableID = StableID, Node extends TreeNodeInput<ID> = TreeNodeInput<ID>>
  extends ReorderHostOptions<ID> {
  readonly nodes: readonly (Node & TreeNodeInput<ID>)[]
  readonly layout?: 'tree' | 'columns'
  readonly direction?: ReadingDirection
  readonly readOnly?: boolean
  readonly policies?: Pick<TreeReorderPolicies<NoInfer<ID>>, 'canMove' | 'capacity'>
  readonly onOrderChange?: (nodes: readonly Node[]) => void
  /** Delegate focus restoration to a host that replaces items after a keyboard move. */
  readonly onKeyboardFocus?: (id: ID, previous: HTMLElement, origin: Element, state: TreeReorderState<ID, Node>) => void
}

export interface TreeReorderDropTarget<ID extends StableID = StableID> {
  readonly parentID: ID | null; readonly beforeID?: ID | null
}
type ItemTarget<ID extends StableID> = { readonly kind: 'item'; readonly id: ID; readonly before: boolean }
type PositionTarget<ID extends StableID> = { readonly kind: 'position'; readonly element: HTMLElement; readonly parentID: ID | null; readonly beforeID: ID | null }
type DropTarget<ID extends StableID> = ItemTarget<ID> | PositionTarget<ID>
type PointerLocation = Pick<PointerEvent, 'pointerId' | 'clientX' | 'clientY' | 'target'>
interface ReorderKeyboardOrigin<State> { readonly item: HTMLElement; readonly focused: Element; readonly state: State }
type ReorderKeyboardFocus<ID, State> = (id: ID, previous: HTMLElement, origin: Element, state: State) => void
interface DropFeedback { readonly element: HTMLElement; readonly position: 'before' | 'after' | 'inside' }
/** Every move is one of a group, where a single item is a group of one. A list has no parents. */
interface ReorderMove<ID extends StableID> { readonly ids: readonly ID[]; readonly parentID?: ID | null; readonly beforeID?: ID | null }
interface ReorderPlace<Move> { readonly move: Move; readonly allowed: boolean }
/** What moves together, and the one of them that takes the grasped item along: the item itself or an ancestor. */
interface ReorderGroup<ID extends StableID> { readonly ids: readonly ID[]; readonly leadID: ID }

const idleInteraction: ReorderInteractionSnapshot<never> = /* @__PURE__ */ Object.freeze({ sourceID: null, input: null, target: null, allowed: false, clientPoint: null })
function disconnected(): Result<never> { return failResult('resource-rejection', 'connection-destroyed', 'Reorder is disconnected.') }
function busy(): Result<never> { return failResult('transition-rejection', 'controller-busy', 'Reorder asks its rules about a move at the moment.') }
function destination<ID extends StableID>({ parentID = null, beforeID = null }: ReorderMove<ID>): TreeReorderDropTarget<ID> { return { parentID, beforeID } }
function isMoveKey({ key }: KeyboardEvent): boolean { return key.startsWith('Arrow') || key === 'Home' || key === 'End' }
/** Labels and scripted controls inside an item activate on their own click, so a selection press would toggle twice. */
function insideItemControl(target: EventTarget | null, item: HTMLElement): boolean {
  const control = (target as Element | null)?.closest?.('label,[role="button"],[role="checkbox"],[role="switch"],[role="radio"]')
  return control != null && control !== item && item.contains(control)
}

function sameDropTarget<ID extends StableID>(left: DropTarget<ID> | null, right: DropTarget<ID> | null): boolean {
  if (left === right) return true
  return left?.kind === 'item' && right?.kind === 'item' && left.id === right.id && left.before === right.before
}
interface TreePolicyScope<ID extends StableID> {
  active: boolean; reducing: boolean; readonly columns: boolean
  policies: TreeReorderPolicies<ID> | undefined
  permission: TreeReorderPolicies<ID>['canMove']; capacity: TreeReorderPolicies<ID>['capacity']
}
interface TreeRuntimeScope<ID extends StableID, Node extends TreeNodeInput<ID>> extends TreePolicyScope<ID> {
  onOrderChange: TreeReorderOptions<ID, Node>['onOrderChange']
}

export interface TreeReorderConnection<ID extends StableID = StableID, Node extends TreeNodeInput<ID> = TreeNodeInput<ID>>
  extends ReorderInteractionConnection<ID, TreeReorderState<ID, Node>> {
  getSnapshot(): RevisionSnapshot<TreeReorderState<ID, Node>>
  /** Takes the nodes of the owner. Another order or parent ends a move in progress; other records in the same places do not. */
  syncOrder(nodes: readonly Node[]): Result<RevisionSnapshot<TreeReorderState<ID, Node>>>
  setItemAttributes(element: HTMLElement, id: ID): void
  removeItem(element: HTMLElement): void
  setDropTarget(element: HTMLElement, target: TreeReorderDropTarget<NoInfer<ID>>): void
  removeDropTarget(element: HTMLElement): void
  canMove(id: NoInfer<ID>, target: TreeReorderDropTarget<NoInfer<ID>>): boolean
  handleEvent(event: TreeReorderEvent<ID>): boolean
  /**
   * The tree layout's single Tab stop: the last focused registered item, otherwise the first registered item in
   * tree order. Columns layout keeps every item in the Tab sequence and returns null.
   */
  getTabStop(): ID | null
  disconnect(): void
}

export function createReorder<ID extends StableID>(
  options: SequenceReorderOptions<ID>,
): SequenceReorderConnection<ID>
export function createReorder<ID extends StableID, Node extends TreeNodeInput<ID> = TreeNodeInput<ID>>(
  options: TreeReorderOptions<ID, Node>,
): TreeReorderConnection<ID, Node>
export function createReorder<ID extends StableID, Node extends TreeNodeInput<ID>>(
  options: SequenceReorderOptions<ID> | TreeReorderOptions<ID, Node>,
): SequenceReorderConnection<ID> | TreeReorderConnection<ID, Node> {
  return 'nodes' in options ? unwrap(tryCreateTreeReorder(options)) : unwrap(tryCreateSequenceReorder(options))
}

export function tryCreateReorder<ID extends StableID>(
  options: SequenceReorderOptions<ID>,
): Result<SequenceReorderConnection<ID>>
export function tryCreateReorder<ID extends StableID, Node extends TreeNodeInput<ID> = TreeNodeInput<ID>>(
  options: TreeReorderOptions<ID, Node>,
): Result<TreeReorderConnection<ID, Node>>
export function tryCreateReorder<ID extends StableID, Node extends TreeNodeInput<ID>>(
  options: SequenceReorderOptions<ID> | TreeReorderOptions<ID, Node>,
): Result<SequenceReorderConnection<ID> | TreeReorderConnection<ID, Node>> {
  return 'nodes' in options ? tryCreateTreeReorder(options) : tryCreateSequenceReorder(options)
}

function tryCreateSequenceReorder<ID extends StableID>(
  options: SequenceReorderOptions<ID>,
): Result<SequenceReorderConnection<ID>> {
  const controlled = options.controlled === true
  const direction = options.direction ?? 'ltr'
  if (direction !== 'ltr' && direction !== 'rtl') return failResult('construction', 'invalid-direction', 'Unknown Reorder reading direction.')
  if (options.semantics !== undefined && options.semantics !== 'list' && options.semantics !== 'none') return failResult('construction', 'invalid-option', 'Unknown Reorder semantics.')
  const distance = options.activationDistance
  if (distance !== undefined && !(typeof distance === 'number' && Number.isFinite(distance) && distance >= 0)) {
    return failResult('construction', 'invalid-option', 'Reorder activation distance must be a finite non-negative number.')
  }
  const scope = { onOrderChange: options.onOrderChange }
  const runtime = createSemanticController<
    SequenceReorderState<ID>,
    SequenceReorderEvent<ID>,
    SequenceReorderCommand<ID>,
    SequenceReorderCommand<ID>
  >({
    initial: tryCreateSequenceReorderState(options.ids),
    reducer: applySequenceReorderEvent,
    reconcile: (previous, proposed) => ({ ok: true, value: controlled ? previous : proposed }),
    notify: (previous, proposed) => {
      if (previous !== proposed) scope.onOrderChange?.(proposed.ids)
    },
    toEffect: (command) => command,
    interaction: options.disabled === undefined ? {} : { disabled: options.disabled },
  })
  return runtime.ok
    ? { ok: true, value: new DOMSequenceReorder(options, runtime.value, scope) }
    : runtime
}

function tryCreateTreeReorder<ID extends StableID, Node extends TreeNodeInput<ID>>(
  options: TreeReorderOptions<ID, Node>,
): Result<TreeReorderConnection<ID, Node>> {
  const controlled = options.controlled === true
  const layout = options.layout ?? 'tree', direction = options.direction ?? 'ltr'
  if (layout !== 'tree' && layout !== 'columns') return failResult('construction', 'invalid-option', 'Unknown Reorder layout.')
  if (direction !== 'ltr' && direction !== 'rtl') return failResult('construction', 'invalid-direction', 'Unknown Reorder reading direction.')
  const supplied = options.policies
  if (supplied !== undefined && (supplied === null || typeof supplied !== 'object' || Array.isArray(supplied))) return failResult('construction', 'invalid-reorder-policy', 'Reorder policies require a record.')
  const columns = layout === 'columns', permission = supplied?.canMove, capacity = supplied?.capacity
  const initial = tryCreateTreeReorderState<ID, Node>(options.nodes, columns ? { maxDepth: 1 } : undefined); if (!initial.ok) return initial
  const policies = { ...(columns ? { maxDepth: 1, preserveRoots: true } : {}), ...(permission === undefined ? {} : { canMove: permission }), ...(capacity === undefined ? {} : { capacity }) }
  const admission = applyTreeReorderEvent(initial.value, { type: 'move-nodes', ids: [], parentID: null }, policies); if (!admission.ok) return admission
  const scope: TreeRuntimeScope<ID, Node> = { active: true, reducing: false, columns, permission, capacity, onOrderChange: options.onOrderChange, policies: undefined }
  scope.policies = columns || permission !== undefined || capacity !== undefined ? liveTreePolicies(scope) : undefined
  const runtime = createSemanticController<
    TreeReorderState<ID, Node>,
    TreeReorderEvent<ID>,
    TreeReorderCommand<ID, Node>,
    TreeReorderCommand<ID, Node>
  >({
    initial,
    reducer: (state, event) => {
      scope.reducing = true
      try {
        const result = applyTreeReorderEvent(state, event, scope.policies)
        return scope.active ? result : disconnected()
      } finally { scope.reducing = false }
    },
    reconcile: (previous, proposed) => ({ ok: true, value: controlled ? previous : proposed }),
    notify: (previous, proposed) => {
      if (scope.active && previous !== proposed) scope.onOrderChange?.(proposed.nodes)
    },
    toEffect: (command) => command,
    interaction: { ...(options.disabled === undefined ? {} : { disabled: options.disabled }), ...(options.readOnly === undefined ? {} : { readOnly: options.readOnly }) },
  })
  if (!runtime.ok) return runtime
  try { return { ok: true, value: new DOMTreeReorder(options, runtime.value, scope) } }
  catch (error) { retireTreeScope(scope); throw error }
}

function retireTreeScope<ID extends StableID, Node extends TreeNodeInput<ID>>(scope: TreeRuntimeScope<ID, Node>): void {
  scope.active = false; scope.policies = undefined; scope.permission = undefined; scope.capacity = undefined; scope.onOrderChange = undefined
}

/** Wrappers borrow only a retireable scope, not caller hooks or construction options. */
function liveTreePolicies<ID extends StableID>(scope: TreePolicyScope<ID>): TreeReorderPolicies<ID> {
  return { ...(scope.columns ? { maxDepth: 1, preserveRoots: true } : {}),
    ...(scope.permission === undefined ? {} : { canMove: move => {
      if (!scope.active) return false
      const allowed = scope.permission?.(move); return scope.active && allowed === true
    } }),
    ...(scope.capacity === undefined ? {} : { capacity: parent => {
      if (!scope.active) return 0
      const capacity = scope.capacity?.(parent); return scope.active ? capacity : 0
    } }),
  }
}

abstract class DOMReorderHost<ID extends StableID, State, Event, Move extends Event & ReorderMove<ID>> {
  #root: HTMLElement | undefined
  protected get root(): HTMLElement { return this.#root! }
  protected readonly listeners = new ConnectionListeners()
  #active = true
  protected get active(): boolean { return this.#active }
  readonly #bindings: Map<HTMLElement, DOMAttributeBinding> | undefined
  #focusRecipient: { readonly id: ID; readonly element: HTMLElement; readonly options: FocusOptions | undefined } | undefined
  #focusQueued = false
  #onKeyboardFocus: ReorderKeyboardFocus<ID, State> | undefined
  readonly #flushFocus = (): void => {
    this.#focusQueued = false; const recipient = this.#focusRecipient; this.#focusRecipient = undefined
    if (this.#active && recipient && this.elements.get(recipient.id) === recipient.element && this.root.contains(recipient.element)) recipient.element.focus(recipient.options)
  }
  protected readonly orientation: ReorderOrientation
  protected readonly direction: ReadingDirection
  protected readonly elements = new Map<ID, HTMLElement>()
  #elementOwners = new WeakMap<HTMLElement, ID>()
  protected readonly runtime: SemanticController<State, Event, unknown>
  #onUpdate: (() => void) | undefined
  readonly #keydown: (event: KeyboardEvent) => void
  readonly #pointerdown: (event: PointerEvent) => void
  /** A drop-target refresh replays the last location without the native event's buttons or default action. */
  readonly #pointermove: (event: PointerLocation & Partial<Pick<PointerEvent, 'buttons' | 'preventDefault'>>) => void
  readonly #pointerup: (event: PointerEvent) => void
  readonly #pointercancel: (event: PointerEvent) => void
  /** A touch is captured by the child it lands on, and that child loses it when the root takes over. */
  readonly #capturelost = (event: PointerEvent): void => { if (event.target === this.#root) this.#pointercancel(event) }
  readonly #disabled: boolean
  readonly #handleOnly: boolean
  /** The host owns the accessibility semantics; see `SequenceReorderOptions.semantics`. */
  protected readonly presentational: boolean
  #drag: { readonly id: ID; readonly pointerID: number; readonly order: Sequence<ID> | Tree<ID> } | null = null
  readonly #edgeScroll: boolean
  /** Lives as long as a pointer drag. */
  #dragScroll: DragScroll | undefined
  readonly #activationDistance: number
  readonly #itemRect: SequenceReorderOptions['itemRect']
  protected rectOf(element: HTMLElement): { readonly left: number; readonly top: number; readonly width: number; readonly height: number } {
    return this.#itemRect?.(element) ?? element.getBoundingClientRect()
  }
  /** A press waiting to travel the activation distance; the platform still owns it. */
  #pending: {
    readonly id: ID; readonly item: HTMLElement; readonly origin: HTMLElement; readonly pointerID: number
    /** Whether the browser pans with this pointer. */
    readonly pans: boolean
    readonly x: number; readonly y: number
  } | undefined
  #target: DropTarget<ID> | null = null
  readonly #keyboardMode: 'immediate' | 'preview'
  #onInteractionChange: ReorderHostOptions<ID>['onInteractionChange']
  #getSourceIDs: ReorderHostOptions<ID>['getSourceIDs']
  #onSelectionToggle: ReorderHostOptions<ID>['onSelectionToggle']
  /** What the move in progress takes along. The order it belongs to does not change meanwhile, so neither does the lead. */
  #group: ReorderGroup<ID> | undefined
  #interaction: ReorderInteractionSnapshot<ID> = idleInteraction
  #proposal: Move | null = null
  #preview: { readonly from: State; readonly result: Result<State> } | undefined
  /** A lifted item and its last allowed place. */
  #keyboard: { readonly id: ID; move: Move } | undefined
  readonly #blur = (): void => { this.cancelInteraction() }
  readonly #visibility = (): void => { if (this.#root?.ownerDocument?.hidden) this.cancelInteraction() }
  readonly #focusout = (event: FocusEvent): void => {
    const item = this.#keyboard && this.elements.get(this.#keyboard.id)
    if (item && (!event.relatedTarget || !item.contains(event.relatedTarget as Node))) this.cancelInteraction()
  }
  #sourceFeedback: DOMAttributeBinding | undefined
  #dropFeedback: DOMAttributeBinding | undefined
  #clearingDrag = false
  protected get leadID(): ID | null { return this.#group?.leadID ?? null }
  protected get interactionDisabled(): boolean { return this.#disabled }

  protected constructor(
    options: ReorderHostOptions<ID> & Pick<SequenceReorderOptions<ID>, 'direction' | 'semantics' | 'activationDistance' | 'itemRect'>,
    runtime: SemanticController<State, Event, unknown>,
    managed = false,
    readOnly?: boolean,
    onKeyboardFocus?: ReorderKeyboardFocus<ID, State>,
  ) {
    this.#root = options.root
    this.#bindings = managed ? new Map() : undefined
    this.orientation = options.orientation ?? 'vertical'
    this.direction = options.direction ?? 'ltr'
    this.runtime = runtime
    this.#onUpdate = options.onUpdate
    this.#onKeyboardFocus = onKeyboardFocus
    if (options.keyboardMode !== undefined && options.keyboardMode !== 'immediate' && options.keyboardMode !== 'preview') throw new TypeError('Unknown Reorder keyboard mode.')
    this.#keyboardMode = options.keyboardMode ?? 'immediate'
    this.presentational = options.semantics === 'none'
    this.#activationDistance = options.activationDistance ?? 0
    this.#itemRect = options.itemRect
    this.#onInteractionChange = options.onInteractionChange
    this.#getSourceIDs = options.getSourceIDs
    this.#onSelectionToggle = options.onSelectionToggle
    this.#disabled = options.disabled === true || readOnly === true
    this.#handleOnly = options.handleOnly === true
    this.#edgeScroll = options.edgeScroll !== false
    this.#keydown = (event) => {
      if (!this.#active || event.defaultPrevented || event.isComposing) return
      // Focus navigation stays available while moves are disabled or read-only.
      if (this.#interaction.sourceID === null && !event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
        const id = this.resolveTarget(event.target)
        if (id !== null && this.allowedOrigin(event.target, this.elements.get(id)!, false) && this.navigate(id, event)) {
          event.preventDefault(); return
        }
      }
      if (event.key === 'Escape') this.#pending = undefined
      if (this.#disabled) return
      if (event.key === 'Escape' && this.#interaction.sourceID !== null) { this.cancelInteraction(); event.preventDefault(); return }
      const id = this.resolveTarget(event.target)
      if (id !== null && event.key === ' ' && event.shiftKey && !event.altKey && !event.ctrlKey && !event.metaKey && !event.repeat
        && this.#onSelectionToggle && this.#interaction.sourceID === null && event.target === this.elements.get(id)
        && this.allowedOrigin(event.target, this.elements.get(id)!, false)) {
        event.preventDefault(); this.#onSelectionToggle(id); return
      }
      if (id !== null && !event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey && this.#keyboardMode === 'preview'
        && this.moveOrigin(event.target, this.elements.get(id)!, false)) {
        if (event.key === ' ' || (event.key === 'Enter' && this.#keyboard?.id === id)) {
          event.preventDefault()
          if (this.#keyboard?.id === id) this.commitInteraction()
          else if (event.key === ' ') {
            this.cancelInteraction()
            const group = this.#collect(id)
            if (group === null) return
            this.#group = group
            this.#keyboard = { id, move: this.startOf(group) }
            try { this.publish('start', id, 'keyboard', null, null) }
            catch (error) { try { this.clearDrag() } catch { /* Preserve callback failure. */ } throw error }
          }
          return
        }
        if (this.#keyboard?.id === id && isMoveKey(event)) {
          event.preventDefault()
          try { this.#carry(this.#keyboard, event) }
          catch (error) { try { this.clearDrag() } catch { /* Preserve policy or callback failure. */ } throw error }
          return
        }
      }
      if (!event.altKey) return
      if (this.#keyboard) this.cancelInteraction()
      if (this.#active && id !== null && !event.ctrlKey && !event.metaKey && isMoveKey(event)
        && this.moveOrigin(event.target, this.elements.get(id)!, false) && this.#moveAtOnce(id, event)) event.preventDefault()
    }
    this.#pointerdown = (event) => {
      if (!this.#active || event.defaultPrevented || event.button !== 0 || event.isPrimary === false || this.#disabled || this.#drag !== null || this.#clearingDrag) return
      const id = this.resolveTarget(event.target)
      const item = id === null ? undefined : this.elements.get(id)
      // Selection belongs to the item body; a modified press on a handle or native control keeps its usual meaning.
      if (id !== null && item && (event.ctrlKey || event.metaKey) && this.#onSelectionToggle
        && this.allowedOrigin(event.target, item, false) === item && !insideItemControl(event.target, item)) {
        event.preventDefault()
        this.cancelInteraction(); if (!this.#active) return
        item.focus(POINTER_FOCUS)
        this.#onSelectionToggle?.(id)
        return
      }
      const origin = item === undefined ? null : this.moveOrigin(event.target, item, this.#handleOnly)
      if (id === null || !item || !origin || !this.#active) return
      this.cancelInteraction(); if (!this.#active) return
      if (this.#activationDistance > 0) {
        this.#pending = { id, item, origin, pointerID: event.pointerId, pans: event.pointerType !== 'mouse', x: event.clientX, y: event.clientY }
        return
      }
      event.preventDefault()
      this.#startPointerDrag(id, item, origin, event.pointerId, event.clientX, event.clientY)
    }
    this.#pointermove = (event) => {
      const pending = this.#pending
      if (this.#active && pending?.pointerID === event.pointerId) {
        // Without capture, a release outside the root never arrives; a move with no button pressed ends the press.
        if (((event.buttons ?? 1) & 1) === 0) { this.#pending = undefined; return }
        const dx = Math.abs(event.clientX - pending.x), dy = Math.abs(event.clientY - pending.y)
        const [along, across] = this.orientation === 'horizontal' ? [dx, dy] : [dy, dx]
        const distance = this.#activationDistance
        if (pending.pans && across >= distance && across > along) { this.#pending = undefined; return }
        if (along < distance) return
        this.#pending = undefined
        event.preventDefault?.()
        this.#startPointerDrag(pending.id, pending.item, pending.origin, pending.pointerID, pending.x, pending.y)
      }
      const drag = this.#drag
      if (!this.#active || drag?.pointerID !== event.pointerId) return
      this.#dragScroll?.move(event.clientX, event.clientY)
      try {
        if (this.order() !== drag.order) { this.clearDrag(); return }
        const target = this.resolveDrop(event), point = { x: event.clientX, y: event.clientY }
        if (!this.#active || this.#drag !== drag) return
        if (this.order() !== drag.order) { this.clearDrag(); return }
        if (sameDropTarget(this.#target, target)) {
          this.publish('preview', drag.id, 'pointer', this.#interaction.target, point, this.#interaction.allowed)
          return
        }
        this.#target = target
        const move = target === null ? null : this.#moveTo(target, drag.id, this.#group!)
        const place = move === null ? null : this.admit(move)
        if (!this.#active || this.#drag !== drag) return
        this.#proposal = place === null ? null : place.move; this.#preview = undefined
        const allowed = place?.allowed === true
        this.publish('preview', drag.id, 'pointer', place === null ? null : destination(place.move), point, allowed)
        if (this.#bindings) {
          const previous = this.#dropFeedback; this.#dropFeedback = undefined; previous?.disconnect()
          if (!this.#active || this.#drag !== drag || this.#target !== target || target === null || place === null) return
          const feedback = this.feedback(target, place.move)
          if (feedback === null) return
          const binding = this.#dropFeedback = createDOMAttributeBinding(feedback.element)
          binding.apply({ 'data-sectile-reorder-drop': feedback.position,
            'data-sectile-reorder-drop-axis': place.move.parentID == null ? 'horizontal' : this.orientation,
            'data-sectile-reorder-drop-allowed': String(allowed) })
        }
      } catch (error) { try { this.clearDrag() } catch { /* Preserve hit-test or feedback failure. */ } throw error }
    }
    this.#pointerup = (event) => {
      if (this.#pending?.pointerID === event.pointerId) this.#pending = undefined
      if (!this.#active || this.#drag?.pointerID !== event.pointerId) return
      this.commitInteraction()
    }
    this.#pointercancel = (event) => {
      if (this.#pending?.pointerID === event.pointerId) this.#pending = undefined
      if (this.#active && this.#drag?.pointerID === event.pointerId) this.clearDrag()
    }
    try {
      const rootAttributes = getReorderRootAttributes(options)
      if (managed) this.writeAttributes(this.root, { ...rootAttributes, 'data-readonly': readOnly ? 'true' : undefined })
      else {
        setInteractionAttributes(this.root, options)
        if (readOnly !== undefined) this.writeAttributes(this.root, { 'data-readonly': readOnly ? 'true' : undefined })
        if (!this.presentational) {
          if (rootAttributes['aria-label'] !== undefined) this.root.setAttribute('aria-label', rootAttributes['aria-label'])
          this.root.setAttribute('aria-roledescription', String(rootAttributes['aria-roledescription']))
        }
      }
      this.listeners.add(this.root, 'keydown', this.#keydown)
      this.listeners.add(this.root, 'pointerdown', this.#pointerdown)
      this.listeners.add(this.root, 'pointermove', this.#pointermove)
      this.listeners.add(this.root, 'pointerup', this.#pointerup)
      this.listeners.add(this.root, 'pointercancel', this.#pointercancel)
      this.listeners.add(this.root, 'lostpointercapture', this.#capturelost)
      this.listeners.add(this.root, 'focusout', this.#focusout)
      this.root.ownerDocument?.addEventListener?.('visibilitychange', this.#visibility)
      this.root.ownerDocument?.defaultView?.addEventListener?.('blur', this.#blur)
    } catch (error) { try { DOMReorderHost.prototype.disconnect.call(this) } catch { /* Preserve acquisition failure. */ } throw error }
  }

  /** What a move belongs to: the same object until an item changes its place. */
  protected abstract order(): Sequence<ID> | Tree<ID>
  /** The group of a move from an item, which may be taken along by another one; null when the item is not in the order. */
  protected abstract gather(ids: readonly ID[], primary: ID): ReorderGroup<ID> | null
  /** A move that leaves the lead where it is. */
  protected abstract startOf(group: ReorderGroup<ID>): Move
  /** The next place from a move in the direction of a key: null at the end of the way, undefined for a key without one. */
  protected abstract step(move: Move, event: KeyboardEvent): ReorderPlace<Move> | null | undefined
  /** The move of a group to where the pointer is, or null when that is no place any more. */
  protected abstract drop(target: DropTarget<ID>, group: ReorderGroup<ID>): Move | null
  /** Judges a move and names its place by an item that stays. */
  protected abstract admit(move: Move): ReorderPlace<Move>
  protected abstract preview(move: Move): Result<State>
  protected abstract projectItem(element: HTMLElement, id: ID): void
  protected feedback(_target: DropTarget<ID>, _move: Move): DropFeedback | null { return null }
  /** Moves focus for an unmodified key; returns whether the layout consumed the key. */
  protected navigate(_id: ID, _event: KeyboardEvent): boolean { return false }
  protected notifyUpdate(): void { if (this.#active) this.#onUpdate?.() }

  public handleEvent(event: Event): boolean { return this.send(event) !== 'refused' }
  protected send(event: Event): 'refused' | 'unchanged' | 'asked' {
    if (!this.#active) return 'refused'
    const previous = this.runtime.getSnapshot().state
    const result = this.runtime.handle(event)
    if (!this.updated(result.ok, previous)) return 'refused'
    return result.commands.length === 0 ? 'unchanged' : 'asked'
  }

  /** What a move of the item takes along, or null when it cannot start. */
  #collect(primary: ID): ReorderGroup<ID> | null {
    const order = this.order()
    const selected = this.#active ? this.#getSourceIDs?.(primary) : undefined
    if (!this.#active || this.order() !== order || !this.elements.has(primary)
      || this.#drag !== null || this.#keyboard !== undefined || (selected !== undefined && !Array.isArray(selected))) return null
    if (selected?.includes(primary) !== true) return this.gather([primary], primary)
    // A disabled or fixed item stays in place, so it does not travel with a selection either.
    return this.gather(selected.filter((id) => {
      const item = this.elements.get(id)
      return id === primary || (item?.getAttribute?.('aria-disabled') !== 'true' && !isFixedItem(item))
    }), primary)
  }

  /** Takes a lifted item on. A refused place is told and not taken, so the next key goes on from the last allowed one. */
  #carry(session: { readonly id: ID; move: Move }, event: KeyboardEvent): void {
    const place = this.step(session.move, event)
    if (!place || !this.#active || this.#keyboard !== session) return
    if (place.allowed) session.move = place.move
    this.#proposal = place.move; this.#preview = undefined
    this.publish('preview', session.id, 'keyboard', destination(place.move), null, place.allowed)
    if (place.allowed) this.focusKeyboard(session.id, undefined)
  }

  /**
   * Moves an item, and what is selected with it, by one key. Tells whether the key belongs to the list. It does at the
   * end of the way too, where the browser would go back a page or home for it.
   */
  #moveAtOnce(id: ID, event: KeyboardEvent): boolean {
    const group = this.#collect(id)
    if (group === null) return false
    const place = this.step(this.startOf(group), event)
    if (place?.allowed === true && this.#active) {
      const origin = this.captureKeyboardOrigin(id)
      if (this.handleEvent(place.move)) this.focusKeyboard(id, origin)
    }
    return place !== undefined
  }

  /** An item is no place for itself. */
  #moveTo(target: DropTarget<ID>, id: ID, group: ReorderGroup<ID>): Move | null {
    return target.kind === 'item' && target.id === id ? null : this.drop(target, group)
  }

  public getInteractionSnapshot(): ReorderInteractionSnapshot<ID> { return this.#interaction }
  public getPreviewState(): Result<State> {
    if (!this.#active) return disconnected()
    const { state } = this.runtime.getSnapshot()
    if (this.#proposal === null || !this.#interaction.allowed) return { ok: true, value: state }
    if (this.#preview?.from === state) return this.#preview.result
    const interaction = this.#interaction, proposal = this.#proposal
    const result = this.preview(proposal)
    if (!this.#active) return disconnected()
    if (this.#interaction !== interaction || this.#proposal !== proposal) return busy()
    this.#preview = { from: state, result }
    return result
  }
  public cancelInteraction(): void { this.clearDrag() }
  public refreshDropTarget(): void {
    const drag = this.#drag, point = this.#interaction.clientPoint, root = this.#root
    if (!this.#active || !drag || !point || !root) return
    this.#target = null
    this.#pointermove({ pointerId: drag.pointerID, clientX: point.x, clientY: point.y, target: root })
  }
  private publish(type: ReorderInteractionChange<ID>['type'], sourceID: ID, input: 'pointer' | 'keyboard',
    target: TreeReorderDropTarget<ID> | null, clientPoint: ReorderInteractionSnapshot<ID>['clientPoint'], allowed = false): void {
    const ids = this.#group?.ids ?? []
    const interaction = this.#interaction = Object.freeze({ sourceID, input, target: target === null ? null : Object.freeze(target), allowed,
      ...(ids.length > 1 || ids[0] !== sourceID ? { sourceIDs: ids } : {}),
      clientPoint: clientPoint === null ? null : Object.freeze(clientPoint) })
    this.#onInteractionChange?.({ type, interaction })
    if (this.#active && this.#interaction === interaction) this.#onUpdate?.()
  }
  private finish(type: 'commit' | 'cancel', interaction: ReorderInteractionSnapshot<ID>, accepted?: boolean): void {
    let failed = false, first: unknown
    const drain = (operation: () => void): void => { try { operation() } catch (error) { if (!failed) { failed = true; first = error } } }
    drain(() => this.#onInteractionChange?.({ type, interaction, ...(accepted === undefined ? {} : { accepted }) }))
    drain(() => this.#onInteractionChange?.({ type: 'end', interaction }))
    if (this.#active) drain(() => this.#onUpdate?.())
    if (failed) throw first
  }
  private commitInteraction(): void {
    const interaction = this.#interaction, move = this.#proposal, target = this.#target, group = this.#group
    const order = this.order()
    const source = interaction.sourceID === null ? undefined : this.elements.get(interaction.sourceID)
    const keyboardOrigin = interaction.input === 'keyboard' && interaction.sourceID !== null
      ? this.captureKeyboardOrigin(interaction.sourceID) : undefined
    const valid = this.#keyboard !== undefined || this.#drag?.order === order
    this.clearDrag(false)
    if (!this.#active || interaction.sourceID === null) return
    if (!valid || this.order() !== order || this.elements.get(interaction.sourceID) !== source
      || !interaction.allowed || move === null || (target !== null && this.drop(target, group!) === null)) {
      this.finish('cancel', interaction); return
    }
    let asked: boolean
    try { asked = this.send(move) === 'asked' }
    catch (error) { try { this.finish('cancel', interaction) } catch { /* Preserve order callback failure. */ } throw error }
    if (!this.#active) return
    this.finish(asked ? 'commit' : 'cancel', interaction, asked ? this.order() !== order : undefined)
    if (asked && this.#interaction.sourceID === null) {
      if (interaction.input === 'keyboard') this.focusKeyboard(interaction.sourceID, keyboardOrigin)
      else this.focus(interaction.sourceID, { focusVisible: false })
    }
  }

  protected refresh(): void {
    if (!this.#active) return
    for (const [id, element] of this.elements) this.projectItem(element, id)
  }

  protected updated(ok: boolean, previous: State): boolean {
    if (!this.#active) return false
    if (ok) {
      if (this.runtime.getSnapshot().state !== previous) { this.cancelInteraction(); this.refresh() }
      if (!this.#active) return false
      this.#onUpdate?.()
    }
    return ok
  }

  protected captureKeyboardOrigin(id: ID): ReorderKeyboardOrigin<State> | undefined {
    if (this.#onKeyboardFocus === undefined) return undefined
    const item = this.elements.get(id)
    const focused = item && focusedElementOf(item)
    return item && focused && item.contains(focused) ? { item, focused, state: this.runtime.getSnapshot().state } : undefined
  }

  protected focusKeyboard(id: ID, origin: ReorderKeyboardOrigin<State> | undefined): void {
    if (this.#onKeyboardFocus === undefined) this.focus(id)
    else if (this.#active && origin) this.#onKeyboardFocus(id, origin.item, origin.focused, origin.state)
  }

  protected focus(id: ID, options?: FocusOptions): void {
    const element = this.elements.get(id)
    if (this.#bindings) {
      if (!this.#active || !element) return
      this.#focusRecipient = { id, element, options }; if (this.#focusQueued) return; this.#focusQueued = true
      queueMicrotask(this.#flushFocus)
      return
    }
    queueMicrotask(() => {
      if (!this.#active || element === undefined || this.elements.get(id) !== element) return
      const target = this.presentational ? element.querySelector<HTMLElement>('[data-sectile-reorder-handle]') ?? element : element
      target.focus(options)
    })
  }

  public setItemAttributes(element: HTMLElement, id: ID): void {
    if (!this.#active || !this.acceptsItem(id)) return
    if (this.#bindings && element === this.root) throw new TypeError('A Reorder root cannot register as its own item.')
    const ownedID = this.#elementOwners.get(element)
    if (ownedID !== undefined && ownedID !== id) this.removeItem(element)
    const previous = this.elements.get(id)
    if (previous !== undefined && previous !== element) this.removeItem(previous)
    if (!this.#active) return
    this.elements.set(id, element)
    this.#elementOwners.set(element, id)
    try {
      const attributes = getReorderItemAttributes({ columns: this.#bindings !== undefined, tabIndex: element.tabIndex, fixed: isFixedItem(element) })
      // Columns project their placement-specific shortcuts in projectItem.
      if (this.#bindings) this.writeAttributes(element, { tabindex: attributes['tabindex'] })
      else if (!this.presentational) {
        element.tabIndex = attributes['tabindex'] as number
        this.writeAttributes(element, { 'aria-keyshortcuts': attributes['aria-keyshortcuts'] })
      }
      this.projectItem(element, id)
    } catch (error) { try { this.removeItem(element) } catch { /* Preserve projection acquisition failure. */ } throw error }
  }

  public removeItem(element: HTMLElement): void {
    const id = this.#elementOwners.get(element)
    if (id === undefined) return
    let failed = false, first: unknown
    try { if (this.#keyboard?.id === id || this.#drag?.id === id || (this.#target?.kind === 'item' && this.#target.id === id)) this.clearDrag() }
    catch (error) { failed = true; first = error }
    this.elements.delete(id)
    this.#elementOwners.delete(element)
    if (this.#focusRecipient?.element === element) this.#focusRecipient = undefined
    const binding = this.#bindings?.get(element); this.#bindings?.delete(element)
    try { binding?.disconnect() } catch (error) { if (!failed) { failed = true; first = error } }
    if (failed) throw first
  }

  public disconnect(): void {
    if (!this.#active) return; this.#active = false
    const root = this.root; let failed = false, first: unknown
    const drain = (operation: () => void): void => { try { operation() } catch (error) { if (!failed) { failed = true; first = error } } }
    drain(() => this.clearDrag())
    drain(() => this.listeners.remove())
    drain(() => root.ownerDocument?.removeEventListener?.('visibilitychange', this.#visibility))
    drain(() => root.ownerDocument?.defaultView?.removeEventListener?.('blur', this.#blur))
    this.elements.clear(); this.#elementOwners = new WeakMap(); this.#focusRecipient = undefined; this.#onUpdate = undefined; this.#onKeyboardFocus = undefined
    this.#onInteractionChange = undefined; this.#getSourceIDs = undefined; this.#onSelectionToggle = undefined
    if (this.#bindings) { for (const binding of this.#bindings.values()) drain(() => binding.disconnect()); this.#bindings.clear() }
    this.#root = undefined
    if (failed) throw first
  }

  protected resolveTarget(target: EventTarget | null): ID | null {
    return findDelegatedIdentity(target, this.root, this.#elementOwners)
  }

  protected acceptsItem(_id: ID): boolean { return true }
  /** The root captures the pointer, so an event names the root: only the position tells where the pointer is. */
  protected resolveDrop(event: PointerLocation): DropTarget<ID> | null {
    const id = this.nearest(event, this.elements)
    return id === null ? null : this.itemTarget(id, event)
  }
  /** Which half of an item the pointer is over. In a right-to-left row the right half comes first. */
  protected itemTarget(id: ID, event: PointerLocation, axis = this.orientation, element = this.elements.get(id)): ItemTarget<ID> | null {
    if (!element) return null; const rect = this.rectOf(element)
    return { kind: 'item', id, before: axis === 'vertical' ? event.clientY < rect.top + rect.height / 2
      : (event.clientX < rect.left + rect.width / 2) === (this.direction === 'ltr') }
  }
  protected invalidateTarget(target: DropTarget<ID>): void { if (this.#target === target) this.clearDrag() }
  protected writeAttributes(element: HTMLElement, values: Readonly<Record<string, string | number | undefined>>): void {
    if (!this.#active) return
    if (this.#bindings) { let binding = this.#bindings.get(element); if (!binding) this.#bindings.set(element, binding = createDOMAttributeBinding(element)); binding.apply(values) }
    else for (const [name, value] of Object.entries(values)) {
      if (name === 'data-reorder-id') element.dataset['reorderId'] = String(value)
      else if (value === undefined) element.removeAttribute(name); else element.setAttribute(name, String(value))
    }
  }

  private allowedOrigin(target: EventTarget | null, item: HTMLElement, handleOnly: boolean): HTMLElement | null {
    if (item.hasAttribute?.('disabled') || item.getAttribute?.('aria-disabled') === 'true') return null
    let element = target as HTMLElement | null
    while (element && element !== item) {
      if (element.hasAttribute?.('disabled')) return null
      if (element.hasAttribute?.('data-sectile-reorder-handle')) return element
      if (isNativeInteractionTarget(element)) return null
      element = element.parentElement
    }
    return !handleOnly || item.hasAttribute?.('data-sectile-reorder-handle') === true ? item : null
  }

  /** Where a move may start. A fixed item still takes focus, navigation and selection, and one already lifted goes on. */
  private moveOrigin(target: EventTarget | null, item: HTMLElement, handleOnly: boolean): HTMLElement | null {
    const lifted = this.#keyboard !== undefined && this.elements.get(this.#keyboard.id) === item
    return isFixedItem(item) && !lifted ? null : this.allowedOrigin(target, item, handleOnly)
  }

  /** What stands nearest to the pointer. Boxes that wrap onto several lines share an axis but not a line, so the line of the pointer decides first. */
  protected nearest<Place>(event: PointerLocation, boxes: Iterable<readonly [Place, HTMLElement]>): Place | null {
    let nearest: { readonly place: Place; readonly lane: number; readonly distance: number } | null = null
    for (const [place, element] of boxes) {
      const { left, top, width, height } = this.rectOf(element)
      // What is not displayed has no box and stands nowhere.
      if (width === 0 && height === 0) continue
      const x = Math.max(left - event.clientX, event.clientX - left - width, 0), y = Math.max(top - event.clientY, event.clientY - top - height, 0)
      const lane = this.orientation === 'horizontal' ? y : x, distance = this.orientation === 'horizontal' ? x : y
      if (nearest === null || lane < nearest.lane - 0.5 || (lane <= nearest.lane + 0.5 && distance < nearest.distance)) nearest = { place, lane, distance }
    }
    return nearest?.place ?? null
  }

  #startPointerDrag(id: ID, item: HTMLElement, origin: HTMLElement, pointerID: number, x: number, y: number): void {
    origin.focus(POINTER_FOCUS)
    if (!this.#active || this.elements.get(id) !== item || (origin !== item && !item.contains(origin)) || this.#drag !== null || this.#clearingDrag) return
    const group = this.#collect(id)
    if (group === null || this.elements.get(id) !== item) return
    this.#group = group
    const drag = this.#drag = { id, pointerID, order: this.order() }
    this.#target = { kind: 'item', id, before: true }
    try {
      this.root.setPointerCapture?.(pointerID)
      if (this.#bindings && this.#active && this.#drag === drag) {
        if (this.order() !== drag.order) { this.clearDrag(); return }
        const binding = this.#sourceFeedback = createDOMAttributeBinding(this.elements.get(id)!)
        binding.apply({ 'data-sectile-reorder-dragging': '' })
      }
      if (this.#active && this.#drag === drag) this.#dragScroll = this.#followScroll(item, { x, y })
      if (this.#active && this.#drag === drag) this.publish('start', id, 'pointer', null, { x, y })
    }
    catch (error) { try { this.clearDrag() } catch { /* Preserve capture acquisition failure. */ } throw error }
  }

  #followScroll(source: HTMLElement, point: { readonly x: number; readonly y: number }): DragScroll | undefined {
    const root = this.root, view = root.ownerDocument?.defaultView
    if (typeof view?.requestAnimationFrame !== 'function' || typeof root.ownerDocument.elementFromPoint !== 'function') return undefined
    return new DragScroll({
      root, source, edges: this.#edgeScroll, along: this.orientation === 'horizontal' ? 'x' : 'y',
      holds: (container) => {
        for (const element of this.elements.values()) if (element !== container && container.contains(element)) return true
        return false
      },
      reaches: (axis, position, direction) => {
        for (const element of this.elements.values()) {
          const { left, top, width, height } = this.rectOf(element)
          if (width === 0 && height === 0) continue
          const middle = axis === 'x' ? left + width / 2 : top + height / 2
          if (direction < 0 ? middle < position : middle > position) return true
        }
        return false
      },
      onScroll: () => { this.refreshDropTarget() },
    }, view, point)
  }

  protected clearDrag(notify = true): void {
    this.#pending = undefined
    if (this.#clearingDrag) return
    if (this.#drag === null && this.#keyboard === undefined && this.#interaction.sourceID === null) return
    this.#clearingDrag = true
    const pointerID = this.#drag?.pointerID
    const interaction = this.#interaction, dragScroll = this.#dragScroll
    this.#drag = null
    this.#dragScroll = undefined
    this.#target = null
    this.#keyboard = undefined; this.#proposal = null; this.#preview = undefined; this.#group = undefined
    this.#interaction = idleInteraction
    const root = this.#root, source = this.#sourceFeedback, target = this.#dropFeedback
    this.#sourceFeedback = undefined; this.#dropFeedback = undefined
    let failed = false, first: unknown
    const drain = (operation: () => void): void => { try { operation() } catch (error) { if (!failed) { failed = true; first = error } } }
    try {
      drain(() => dragScroll?.stop())
      drain(() => source?.disconnect()); drain(() => target?.disconnect())
      drain(() => { if (root && pointerID !== undefined && (root.hasPointerCapture?.(pointerID) ?? true)) root.releasePointerCapture?.(pointerID) })
    } finally { this.#clearingDrag = false }
    if (notify && interaction.sourceID !== null) {
      drain(() => this.finish('cancel', interaction))
    }
    if (failed) throw first
  }
}

class DOMSequenceReorder<ID extends StableID>
  extends DOMReorderHost<ID, SequenceReorderState<ID>, SequenceReorderEvent<ID>, SequenceReorderItemsMove<ID>>
  implements SequenceReorderConnection<ID> {
  readonly #scope: { onOrderChange: SequenceReorderOptions<ID>['onOrderChange'] }
  public constructor(
    options: SequenceReorderOptions<ID>,
    runtime: SemanticController<SequenceReorderState<ID>, SequenceReorderEvent<ID>, unknown>,
    scope: { onOrderChange: SequenceReorderOptions<ID>['onOrderChange'] },
  ) { super(options, runtime); this.#scope = scope }
  public override disconnect(): void { this.#scope.onOrderChange = undefined; super.disconnect() }
  public getSnapshot(): RevisionSnapshot<SequenceReorderState<ID>> { return this.runtime.getSnapshot() }
  public syncOrder(ids: readonly ID[]): Result<RevisionSnapshot<SequenceReorderState<ID>>> {
    if (!this.active) return disconnected()
    const snapshot = this.getSnapshot()
    if (sameStableIDOrder(snapshot.state.ids, ids)) return { ok: true, value: snapshot }
    const result = this.runtime.replace(tryCreateSequenceReorderState(ids))
    if (result.ok) { this.cancelInteraction(); this.refresh() }
    return result
  }
  protected order(): Sequence<ID> { return getSequenceReorderOrder(this.getSnapshot().state) }
  protected gather(ids: readonly ID[], primary: ID): ReorderGroup<ID> | null {
    const { state } = this.getSnapshot()
    return getSequenceReorderOrder(state).contains(primary) ? { ids: getSequenceReorderCohort(state, ids), leadID: primary } : null
  }
  protected startOf({ ids, leadID }: ReorderGroup<ID>): SequenceReorderItemsMove<ID> { return { type: 'move-items', ids, beforeID: leadID } }
  protected step(move: SequenceReorderItemsMove<ID>, { key }: KeyboardEvent): ReorderPlace<SequenceReorderItemsMove<ID>> | null | undefined {
    const step: ReorderStep | null = key === 'Home' ? 'first' : key === 'End' ? 'last' : key === 'ArrowUp' ? 'previous' : key === 'ArrowDown' ? 'next'
      // Only a row follows the reading direction. In a column, left is up and right is down.
      : horizontalArrow(key, this.orientation === 'horizontal' ? this.direction : 'ltr')
    if (step === null) return undefined
    const next = stepSequenceReorder(this.getSnapshot().state, move, step)
    return next && { move: next, allowed: true }
  }
  protected drop(target: DropTarget<ID>, { ids }: ReorderGroup<ID>): SequenceReorderItemsMove<ID> | null {
    const order = getSequenceReorderOrder(this.getSnapshot().state)
    const index = target.kind === 'item' ? order.indexOf(target.id) : null
    return index === null ? null : { type: 'move-items', ids, beforeID: order.at((target as ItemTarget<ID>).before ? index : index + 1) }
  }
  protected admit(move: SequenceReorderItemsMove<ID>): ReorderPlace<SequenceReorderItemsMove<ID>> {
    const place = stepSequenceReorder(this.getSnapshot().state, move, 'stay')
    return { move: place ?? move, allowed: place !== null }
  }
  protected preview(move: SequenceReorderItemsMove<ID>): Result<SequenceReorderState<ID>> {
    const result = applySequenceReorderEvent(this.getSnapshot().state, move)
    return result.ok ? { ok: true, value: result.value.state } : result
  }
  protected projectItem(element: HTMLElement, id: ID): void {
    const order = getSequenceReorderOrder(this.getSnapshot().state)
    const index = order.indexOf(id)
    if (index === null) return
    element.dataset['reorderId'] = stableIDToken(id)
    if (this.presentational) return
    element.setAttribute('aria-posinset', String(index + 1))
    element.setAttribute('aria-setsize', String(order.size))
  }
}

class DOMTreeReorder<ID extends StableID, Node extends TreeNodeInput<ID>>
  extends DOMReorderHost<ID, TreeReorderState<ID, Node>, TreeReorderEvent<ID>, TreeReorderNodesMove<ID>>
  implements TreeReorderConnection<ID, Node> {
  readonly #targets = new Map<HTMLElement, PositionTarget<ID>>()
  #targetOwners = new WeakMap<HTMLElement, PositionTarget<ID>>()
  readonly #scope: TreeRuntimeScope<ID, Node>
  /** Last focused item; the effective Tab stop falls back to tree order when it is absent. */
  #focusedID: ID | null = null
  #tabStop: { readonly id: ID; readonly element: HTMLElement } | undefined
  readonly #focusin = (event: FocusEvent): void => {
    if (!this.active) return
    const id = this.resolveTarget(event.target)
    if (id === null || id === this.#focusedID) return
    this.#focusedID = id; this.#syncTabStop()
  }
  public constructor(
    options: TreeReorderOptions<ID, Node>,
    runtime: SemanticController<TreeReorderState<ID, Node>, TreeReorderEvent<ID>, unknown>,
    scope: TreeRuntimeScope<ID, Node>,
  ) {
    super(options, runtime, scope.columns, options.readOnly, options.onKeyboardFocus); this.#scope = scope
    if (!scope.columns) {
      try { this.listeners.add(this.root, 'focusin', this.#focusin) }
      catch (error) { try { super.disconnect() } catch { /* Preserve acquisition failure. */ } throw error }
    }
  }
  public getSnapshot(): RevisionSnapshot<TreeReorderState<ID, Node>> { return this.runtime.getSnapshot() }
  public getTabStop(): ID | null { return this.active && !this.#scope.columns ? this.#tabStop?.id ?? null : null }
  public override setItemAttributes(element: HTMLElement, id: ID): void {
    super.setItemAttributes(element, id)
    const stop = this.#tabStop
    if (stop !== undefined && this.#focusedID === null && this.elements.get(stop.id) === stop.element && this.elements.get(id) === element) {
      // The fallback stop is the first registered item in tree order, so a registration replaces it only when earlier.
      const order = getTreeReorderHierarchy(this.getSnapshot().state).preorder()
      const index = order.indexOf(id), current = order.indexOf(stop.id)
      if (index !== null && current !== null) { if (index < current) this.#syncTabStop(id); return }
    }
    this.#syncTabStop()
  }
  public override removeItem(element: HTMLElement): void {
    const stop = this.#tabStop
    super.removeItem(element)
    if (stop !== undefined && stop.element !== element && this.elements.get(stop.id) === stop.element) return
    this.#syncTabStop()
  }
  protected override refresh(): void { super.refresh(); this.#syncTabStop() }
  /**
   * Keeps exactly one registered tree item at tabindex 0 and reports a changed Tab stop to the host.
   * `first` is a caller-proven first registered item in tree order, which avoids rescanning unmounted predecessors.
   */
  #syncTabStop(first?: ID): void {
    if (!this.active || this.#scope.columns) return
    const tree = getTreeReorderHierarchy(this.getSnapshot().state)
    let id: ID | null = this.#focusedID !== null && this.elements.has(this.#focusedID) && tree.has(this.#focusedID) ? this.#focusedID : null
    if (id === null) id = first ?? this.#registered(tree.preorder(), 0, 1)
    const previous = this.#tabStop, element = id === null ? undefined : this.elements.get(id)
    this.#tabStop = id === null || element === undefined ? undefined : { id, element }
    if (previous !== undefined && previous.element !== element && this.elements.get(previous.id) === previous.element) previous.element.tabIndex = -1
    if (element !== undefined && element.tabIndex !== 0) element.tabIndex = 0
    if (previous?.id !== id || previous?.element !== element) this.notifyUpdate()
  }
  /** The first registered item from `start` in `step` direction along a tree-order sequence. */
  #registered(order: Sequence<ID>, start: number, step: 1 | -1): ID | null {
    for (let index = start, id = order.at(index); id !== null; index += step, id = order.at(index)) {
      if (this.elements.has(id)) return id
    }
    return null
  }
  protected override navigate(id: ID, event: KeyboardEvent): boolean {
    if (this.#scope.columns) return false
    const tree = getTreeReorderHierarchy(this.getSnapshot().state)
    const order = tree.preorder(), index = order.indexOf(id)
    if (index === null) return false
    const along = horizontalArrow(event.key, this.direction)
    let target: ID | null
    if (event.key === 'ArrowDown') target = this.#registered(order, index + 1, 1)
    else if (event.key === 'ArrowUp') target = this.#registered(order, index - 1, -1)
    else if (event.key === 'Home') target = this.#registered(order, 0, 1)
    else if (event.key === 'End') target = this.#registered(order, order.size - 1, -1)
    // Every node stays expanded, so the arrow along the reading direction enters the first child and the other one returns to the parent.
    else if (along === 'next') target = tree.childrenOf(id)?.at(0) ?? null
    else if (along === 'previous') target = tree.parentOf(id)
    else return false
    const element = target === null ? undefined : this.elements.get(target)
    if (target === null || element === undefined || target === id) return true
    this.#focusedID = target; this.#syncTabStop()
    if (this.active && this.elements.get(target) === element) element.focus()
    return true
  }
  public canMove(id: NoInfer<ID>, target: TreeReorderDropTarget<NoInfer<ID>>): boolean {
    if (!this.active || this.interactionDisabled || this.#scope.reducing) return false
    this.#scope.reducing = true
    try {
      const parentID = target.parentID
      if (!this.active) return false
      const beforeID = target.beforeID ?? null
      if (!this.active) return false
      const allowed = canMoveTreeReorderNode(this.getSnapshot().state, { type: 'move-node', id, parentID, beforeID }, this.#scope.policies)
      return this.active && allowed
    } finally { this.#scope.reducing = false }
  }
  public syncOrder(nodes: readonly Node[]): Result<RevisionSnapshot<TreeReorderState<ID, Node>>> {
    if (!this.active) return disconnected()
    if (this.#scope.reducing) return busy()
    const snapshot = this.getSnapshot()
    const next = synchronizeTreeReorderState<ID, Node>(snapshot.state, nodes, this.#scope.columns ? { maxDepth: 1 } : undefined)
    if (next.ok && next.value === snapshot.state) return { ok: true, value: snapshot }
    const order = this.order(), result = this.runtime.replace(next)
    if (result.ok && this.order() !== order) {
      this.cancelInteraction()
      if (this.#scope.columns) {
        const tree = getTreeReorderHierarchy(result.value.state)
        for (const [id, element] of this.elements) if (!tree.has(id)) this.removeItem(element)
      }
      for (const [element, target] of this.#targets) if (!this.validTarget(target)) this.removeDropTarget(element)
      this.refresh()
    }
    return result
  }
  protected order(): Tree<ID> { return getTreeReorderHierarchy(this.getSnapshot().state) }
  protected override send(event: TreeReorderEvent<ID>): 'refused' | 'unchanged' | 'asked' {
    return this.active && this.#scope.reducing ? 'refused' : super.send(event)
  }
  protected gather(ids: readonly ID[], primary: ID): ReorderGroup<ID> | null {
    const { state } = this.getSnapshot(), tree = getTreeReorderHierarchy(state)
    if (!tree.has(primary)) return null
    const roots = getTreeReorderCohort(state, ids)
    let leadID = primary
    while (!roots.includes(leadID)) leadID = tree.parentOf(leadID)!
    return { ids: roots, leadID }
  }
  protected startOf({ ids, leadID }: ReorderGroup<ID>): TreeReorderNodesMove<ID> {
    return { type: 'move-nodes', ids, parentID: getTreeReorderHierarchy(this.getSnapshot().state).parentOf(leadID), beforeID: leadID }
  }
  protected step(move: TreeReorderNodesMove<ID>, event: KeyboardEvent): ReorderPlace<TreeReorderNodesMove<ID>> | null | undefined {
    const { columns } = this.#scope, { key } = event, column = columns && move.parentID === null
    if (columns && event.shiftKey) return undefined
    const along = horizontalArrow(key, this.direction)
    const step: TreeReorderStep | null = key === 'Home' ? 'first' : key === 'End' ? 'last'
      : along !== null ? column ? along : columns ? `${along}-parent` : along === 'next' ? 'inward' : 'outward'
        : column ? null : key === 'ArrowUp' ? 'previous' : key === 'ArrowDown' ? 'next' : null
    return step === null ? undefined : this.#locate(move, step)
  }
  /** The rules of the application are asked here, and cannot change the order meanwhile. */
  #locate(move: TreeReorderNodesMove<ID>, step: TreeReorderStep): ReorderPlace<TreeReorderNodesMove<ID>> | null {
    if (!this.active || this.#scope.reducing) return null
    this.#scope.reducing = true
    try { return stepTreeReorder(this.getSnapshot().state, { move, step }, this.#scope.policies) }
    finally { this.#scope.reducing = false }
  }
  protected admit(move: TreeReorderNodesMove<ID>): ReorderPlace<TreeReorderNodesMove<ID>> {
    return this.#locate(move, 'stay') ?? { move, allowed: false }
  }
  protected preview(move: TreeReorderNodesMove<ID>): Result<TreeReorderState<ID, Node>> {
    if (this.#scope.reducing) return busy()
    this.#scope.reducing = true
    try {
      const result = applyTreeReorderEvent(this.getSnapshot().state, move, this.#scope.policies)
      return result.ok ? { ok: true, value: result.value.state } : result
    } finally { this.#scope.reducing = false }
  }
  protected drop(target: DropTarget<ID>, { ids, leadID }: ReorderGroup<ID>): TreeReorderNodesMove<ID> | null {
    if (target.kind === 'position') return this.#targets.get(target.element) !== target ? null
      : { type: 'move-nodes', ids, parentID: target.parentID, beforeID: target.beforeID }
    const tree = getTreeReorderHierarchy(this.getSnapshot().state)
    if (!tree.has(target.id)) return null
    const parentID = tree.parentOf(target.id)
    // A card over a column goes into it.
    if (this.#scope.columns && parentID === null && tree.parentOf(leadID) !== null) return { type: 'move-nodes', ids, parentID: target.id, beforeID: null }
    const siblings = parentID === null ? tree.roots : tree.childrenOf(parentID)!
    return { type: 'move-nodes', ids, parentID, beforeID: target.before ? target.id : siblings.at(siblings.indexOf(target.id)! + 1) }
  }
  protected override feedback(target: DropTarget<ID>, move: TreeReorderNodesMove<ID>): DropFeedback | null {
    const element = target.kind === 'position' ? target.element : this.elements.get(target.id)
    return element === undefined ? null : { element, position: target.kind === 'position' ? target.beforeID === null ? 'inside' : 'before'
      : move.parentID === target.id ? 'inside' : target.before ? 'before' : 'after' }
  }
  protected projectItem(element: HTMLElement, id: ID): void {
    const tree = getTreeReorderHierarchy(this.getSnapshot().state)
    if (!tree.has(id)) return
    const parentID = tree.parentOf(id)
    const siblings = parentID === null ? tree.roots : tree.childrenOf(parentID)!
    if (this.#scope.columns) {
      const group = element.getAttribute?.('role') === 'group'
      this.writeAttributes(element, { 'data-reorder-id': stableIDToken(id),
        'aria-level': group ? undefined : tree.depthOf(id)! + 1,
        'aria-posinset': group ? undefined : siblings.indexOf(id)! + 1,
        'aria-setsize': group ? undefined : siblings.size,
        'aria-keyshortcuts': getReorderItemAttributes({ columns: true, column: parentID === null, fixed: isFixedItem(element) })['aria-keyshortcuts'] })
    }
    else {
      element.dataset['reorderId'] = stableIDToken(id)
      element.tabIndex = this.#tabStop?.element === element ? 0 : -1
      element.setAttribute('aria-level', String(tree.depthOf(id)! + 1))
      element.setAttribute('aria-posinset', String(siblings.indexOf(id)! + 1))
      element.setAttribute('aria-setsize', String(siblings.size))
    }
  }

  protected override acceptsItem(id: ID): boolean { return !this.#scope.columns || getTreeReorderHierarchy(this.getSnapshot().state).has(id) }
  public setDropTarget(element: HTMLElement, target: TreeReorderDropTarget<ID>): void {
    if (!this.active) return
    const position: PositionTarget<ID> = { kind: 'position', element, parentID: target.parentID, beforeID: target.beforeID ?? null }
    if (!this.active) return
    const previous = this.#targets.get(element)
    if (previous?.parentID === position.parentID && previous.beforeID === position.beforeID) return
    unwrap(applyTreeReorderEvent(this.getSnapshot().state, { type: 'move-nodes', ids: [], parentID: position.parentID, beforeID: position.beforeID }))
    this.removeDropTarget(element); if (!this.active) return
    this.#targets.set(element, position); this.#targetOwners.set(element, position)
  }
  public removeDropTarget(element: HTMLElement): void {
    const target = this.#targets.get(element); if (!target) return
    this.#targets.delete(element); this.#targetOwners.delete(element); this.invalidateTarget(target)
  }
  private validTarget(target: PositionTarget<ID>): boolean {
    return applyTreeReorderEvent(this.getSnapshot().state, { type: 'move-nodes', ids: [], parentID: target.parentID, beforeID: target.beforeID }).ok
  }
  protected override resolveDrop(event: PointerLocation): DropTarget<ID> | null {
    const root = this.root, { columns } = this.#scope
    // Nested items cover each other's boxes, so what is on top decides.
    let hit = elementAt(root, event.clientX, event.clientY)
    if (hit === undefined) hit = event.target as Element | null
    if (!this.active) return null
    const inside = hit !== null && root.contains(hit)
    const id = inside ? this.resolveTarget(hit) : null
    const zone = inside ? findDelegatedIdentity(hit, root, this.#targetOwners) ?? this.#targets.get(root) ?? null : null
    const tree = getTreeReorderHierarchy(this.getSnapshot().state), leadID = this.leadID
    if (columns && leadID !== null && tree.parentOf(leadID) === null) {
      const column = id !== null ? tree.parentOf(id) ?? id : zone !== null ? zone.parentID : this.nearest(event, this.#columnBoxes(tree))
      return column === null ? zone : this.itemTarget(column, event, 'horizontal', this.elements.get(column) ?? (zone ?? this.#targetIn(column))?.element)
    }
    const over = zone !== null && (id === null || !zone.element.contains(this.elements.get(id) ?? null)) ? zone : id === null ? null : this.itemTarget(id, event)
    if (over?.kind === 'position') return this.#placeIn(over.parentID, event, tree, over)
    if (!columns) return over ?? super.resolveDrop(event)
    if (over !== null && tree.parentOf(over.id) !== null) return over
    // A card that is carried out of the board stays in the nearest column, as an item stays in its list.
    const column = over === null ? this.nearest(event, this.#columnBoxes(tree)) : over.id
    return column === null ? null : this.#placeIn(column, event, tree, over)
  }
  /**
   * The place among the items of a parent for a pointer over none of them. A drop target that states its `beforeID`, and
   * one or a column that holds none of the items, is a place itself. The area around the items is none, so the nearest
   * one counts there, as in a list.
   */
  #placeIn(parentID: ID | null, event: PointerLocation, tree: Tree<ID>, over: DropTarget<ID> | null): DropTarget<ID> | null {
    if (over?.kind === 'position') {
      if (over.beforeID !== null) return over
      // A drop target in an item tells the place of that item, as the last cell of a grid does.
      const owner = this.resolveTarget(over.element)
      if (owner !== null && tree.parentOf(owner) === parentID) return over
    }
    const areas = new Set<HTMLElement>(), items: [ID, HTMLElement][] = [], targets: [PositionTarget<ID>, HTMLElement][] = []
    for (const id of (parentID === null ? tree.roots : tree.childrenOf(parentID))?.ids ?? []) {
      const item = this.elements.get(id)
      if (item === undefined) continue
      items.push([id, item])
      for (let area = item.parentElement; area !== null && !areas.has(area); area = area === this.root ? null : area.parentElement) areas.add(area)
    }
    const area = over === null ? null : over.kind === 'position' ? over.element : this.elements.get(over.id)!
    if (area !== null && !areas.has(area)) return over
    for (const target of this.#targets.values()) if (target.parentID === parentID && !areas.has(target.element)) targets.push([target, target.element])
    const place = this.nearest<ID | PositionTarget<ID>>(event, [...targets, ...items])
    return place === null ? parentID === null ? null : { kind: 'item', id: parentID, before: false }
      : typeof place === 'object' ? place : this.itemTarget(place, event)
  }
  /** Everything that tells where a column is: its own element, its cards and its drop targets. */
  *#columnBoxes(tree: Tree<ID>): Iterable<readonly [ID, HTMLElement]> {
    for (const [id, element] of this.elements) yield [tree.parentOf(id) ?? id, element]
    for (const { parentID, element } of this.#targets.values()) if (parentID !== null) yield [parentID, element]
  }
  #targetIn(column: ID): PositionTarget<ID> | undefined {
    for (const target of this.#targets.values()) if (target.parentID === column) return target
    return undefined
  }
  public override disconnect(): void {
    retireTreeScope(this.#scope); this.#targets.clear(); this.#targetOwners = new WeakMap()
    this.#tabStop = undefined; this.#focusedID = null
    super.disconnect()
  }
}
