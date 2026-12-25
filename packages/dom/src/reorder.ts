import type { Result, StableID } from '@sectile/core'
import {
  applySequenceReorderEvent,
  canMoveTreeReorderNodes,
  getTreeReorderCohort,
  applyTreeReorderEvent,
  canMoveTreeReorderNode,
  getSequenceReorderOrder,
  getSequenceReorderCohort,
  getTreeReorderHierarchy,
  tryCreateSequenceReorderState,
  tryCreateTreeReorderState,
  type SequenceReorderCommand,
  type SequenceReorderEvent,
  type SequenceReorderState,
  type TreeReorderEvent,
  type TreeReorderState,
  type TreeReorderPolicies,
} from '@sectile/core/reorder'
import type { RevisionSnapshot } from '@sectile/core/revision'
import type { Tree, TreeNodeInput } from '@sectile/core/tree'
import type { Sequence } from '@sectile/core/sequence'
import { unwrap, failResult } from '@sectile/core/result'
import { createSemanticController, type SemanticController } from '@sectile/core/adapter-runtime'
import { setInteractionAttributes, createDOMAttributeBinding, type DOMAttributeBinding } from './interaction/interaction.attributes.js'
import type { ReadingDirection } from './interaction/keyboard.js'
import { stableIDToken } from './identity.js'
import {findDelegatedIdentity,isNativeInteractionTarget} from './identity/delegated-event.js'
import { ConnectionListeners } from './internal/connection-listeners.js'
import { DragScroll } from './internal/drag-scroll.js'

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
  syncOrder(ids: readonly ID[]): Result<RevisionSnapshot<SequenceReorderState<ID>>>
  setItemAttributes(element: HTMLElement, id: ID): void
  removeItem(element: HTMLElement): void
  handleEvent(event: SequenceReorderEvent<ID>): boolean
  disconnect(): void
}

export interface TreeReorderOptions<ID extends StableID = StableID>
  extends ReorderHostOptions<ID> {
  readonly nodes: readonly TreeNodeInput<ID>[]
  readonly layout?: 'tree' | 'columns'
  readonly direction?: ReadingDirection
  readonly readOnly?: boolean
  readonly policies?: Pick<TreeReorderPolicies<NoInfer<ID>>, 'canMove' | 'capacity'>
  readonly onOrderChange?: (nodes: readonly TreeNodeInput<ID>[]) => void
  /** Delegate focus restoration to a host that replaces items after a keyboard move. */
  readonly onKeyboardFocus?: (id: ID, previous: HTMLElement, origin: Element, state: TreeReorderState<ID>) => void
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
interface DropFeedback {
  readonly element: HTMLElement; readonly position: 'before' | 'after' | 'inside'
  readonly axis: ReorderOrientation; readonly allowed: boolean
}
/** Labels and scripted controls inside an item activate on their own click, so a selection press would toggle twice. */
function insideItemControl(target: EventTarget | null, item: HTMLElement): boolean {
  const control = (target as Element | null)?.closest?.('label,[role="button"],[role="checkbox"],[role="switch"],[role="radio"]')
  return control != null && control !== item && item.contains(control)
}

function sameDropTarget<ID extends StableID>(left: DropTarget<ID> | null, right: DropTarget<ID> | null): boolean {
  if (left === right) return true
  return left?.kind === 'item' && right?.kind === 'item' && left.id === right.id && left.before === right.before
}
interface TreeRuntimeScope<ID extends StableID> {
  active: boolean; reducing: boolean; readonly columns: boolean; readonly direction: ReadingDirection
  policies: TreeReorderPolicies<ID> | undefined
  permission: TreeReorderPolicies<ID>['canMove']; capacity: TreeReorderPolicies<ID>['capacity']
  onOrderChange: TreeReorderOptions<ID>['onOrderChange']
}

export interface TreeReorderConnection<ID extends StableID = StableID> extends ReorderInteractionConnection<ID, TreeReorderState<ID>> {
  getSnapshot(): RevisionSnapshot<TreeReorderState<ID>>
  syncOrder(nodes: readonly TreeNodeInput<ID>[]): Result<RevisionSnapshot<TreeReorderState<ID>>>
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
export function createReorder<ID extends StableID>(
  options: TreeReorderOptions<ID>,
): TreeReorderConnection<ID>
export function createReorder<ID extends StableID>(
  options: SequenceReorderOptions<ID> | TreeReorderOptions<ID>,
): SequenceReorderConnection<ID> | TreeReorderConnection<ID> {
  return 'nodes' in options ? createTreeReorder(options) : createSequenceReorder(options)
}

export function tryCreateReorder<ID extends StableID>(
  options: SequenceReorderOptions<ID>,
): Result<SequenceReorderConnection<ID>>
export function tryCreateReorder<ID extends StableID>(
  options: TreeReorderOptions<ID>,
): Result<TreeReorderConnection<ID>>
export function tryCreateReorder<ID extends StableID>(
  options: SequenceReorderOptions<ID> | TreeReorderOptions<ID>,
): Result<SequenceReorderConnection<ID> | TreeReorderConnection<ID>> {
  return 'nodes' in options ? tryCreateTreeReorder(options) : tryCreateSequenceReorder(options)
}

function createSequenceReorder<ID extends StableID>(
  options: SequenceReorderOptions<ID>,
): SequenceReorderConnection<ID> {
  return unwrap(tryCreateSequenceReorder(options))
}

function tryCreateSequenceReorder<ID extends StableID>(
  options: SequenceReorderOptions<ID>,
): Result<SequenceReorderConnection<ID>> {
  const controlled = options.controlled === true
  const direction = options.direction ?? 'ltr'
  if (direction !== 'ltr' && direction !== 'rtl') return failResult('construction', 'invalid-boundary', 'Unknown Reorder reading direction.')
  if (options.semantics !== undefined && options.semantics !== 'list' && options.semantics !== 'none') return failResult('construction', 'invalid-boundary', 'Unknown Reorder semantics.')
  const distance = options.activationDistance
  if (distance !== undefined && !(typeof distance === 'number' && Number.isFinite(distance) && distance >= 0)) {
    return failResult('construction', 'invalid-boundary', 'Reorder activation distance must be a finite non-negative number.')
  }
  const scope = { onOrderChange: options.onOrderChange, direction }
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
      if (!sameIDs(previous.ids, proposed.ids)) scope.onOrderChange?.(proposed.ids)
    },
    toEffect: (command) => command,
    interaction: options.disabled === undefined ? {} : { disabled: options.disabled },
  })
  return runtime.ok
    ? { ok: true, value: new DOMSequenceReorder(options, runtime.value, scope) }
    : runtime
}

function createTreeReorder<ID extends StableID>(
  options: TreeReorderOptions<ID>,
): TreeReorderConnection<ID> {
  return unwrap(tryCreateTreeReorder(options))
}

function tryCreateTreeReorder<ID extends StableID>(
  options: TreeReorderOptions<ID>,
): Result<TreeReorderConnection<ID>> {
  const controlled = options.controlled === true
  const layout = options.layout ?? 'tree', direction = options.direction ?? 'ltr'
  if (!['tree', 'columns'].includes(layout) || !['ltr', 'rtl'].includes(direction)) return failResult('construction', 'invalid-boundary', 'Unknown Reorder layout or reading direction.')
  const supplied = options.policies
  if (supplied !== undefined && (supplied === null || typeof supplied !== 'object' || Array.isArray(supplied))) return failResult('construction', 'invalid-boundary', 'Reorder policies require a record.')
  const columns = layout === 'columns', permission = supplied?.canMove, capacity = supplied?.capacity
  const initial = tryCreateTreeReorderState(options.nodes, columns ? { maxDepth: 1 } : undefined); if (!initial.ok) return initial
  const policies = { ...(columns ? { maxDepth: 1, preserveRoots: true } : {}), ...(permission === undefined ? {} : { canMove: permission }), ...(capacity === undefined ? {} : { capacity }) }
  const admission = applyTreeReorderEvent(initial.value, { type: 'move-nodes', ids: [], parentID: null }, policies); if (!admission.ok) return admission
  const scope: TreeRuntimeScope<ID> = { active: true, reducing: false, columns, direction, permission, capacity, onOrderChange: options.onOrderChange, policies: undefined }
  scope.policies = columns || permission !== undefined || capacity !== undefined ? liveTreePolicies(scope) : undefined
  const runtime = createSemanticController<
    TreeReorderState<ID>,
    TreeReorderEvent<ID>,
    { readonly type: 'tree-order-changed'; readonly nodes: readonly TreeNodeInput<ID>[] },
    { readonly type: 'tree-order-changed'; readonly nodes: readonly TreeNodeInput<ID>[] }
  >({
    initial,
    reducer: (state, event) => {
      scope.reducing = true
      try {
        const result = applyTreeReorderEvent(state, event, scope.policies)
        return scope.active ? result : failResult('transition-rejection', 'invalid-boundary', 'Reorder connection is disconnected.')
      } finally { scope.reducing = false }
    },
    reconcile: (previous, proposed) => ({ ok: true, value: controlled ? previous : proposed }),
    notify: (previous, proposed) => {
      if (scope.active && !sameNodes(previous.nodes, proposed.nodes)) scope.onOrderChange?.(proposed.nodes)
    },
    toEffect: (command) => command,
    interaction: { ...(options.disabled === undefined ? {} : { disabled: options.disabled }), ...(options.readOnly === undefined ? {} : { readOnly: options.readOnly }) },
  })
  if (!runtime.ok) return runtime
  try { return { ok: true, value: new DOMTreeReorder(options, runtime.value, scope) } }
  catch (error) { retireTreeScope(scope); throw error }
}

function retireTreeScope<ID extends StableID>(scope: TreeRuntimeScope<ID>): void {
  scope.active = false; scope.policies = undefined; scope.permission = undefined; scope.capacity = undefined; scope.onOrderChange = undefined
}

/** Wrappers borrow only a retireable scope, not caller hooks or construction options. */
function liveTreePolicies<ID extends StableID>(scope: TreeRuntimeScope<ID>): TreeReorderPolicies<ID> {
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

abstract class DOMReorderHost<ID extends StableID, State, Event> {
  #root: HTMLElement | undefined
  protected get root(): HTMLElement { return this.#root! }
  protected readonly listeners = new ConnectionListeners()
  #active = true
  protected get active(): boolean { return this.#active }
  readonly #bindings: Map<HTMLElement, DOMAttributeBinding> | undefined
  #focusRecipient: { readonly id: ID; readonly element: HTMLElement } | undefined
  #focusQueued = false
  #onKeyboardFocus: ReorderKeyboardFocus<ID, State> | undefined
  readonly #flushFocus = (): void => {
    this.#focusQueued = false; const recipient = this.#focusRecipient; this.#focusRecipient = undefined
    if (this.#active && recipient && this.elements.get(recipient.id) === recipient.element && this.root.contains(recipient.element)) recipient.element.focus()
  }
  protected readonly orientation: ReorderOrientation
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
  readonly #disabled: boolean
  readonly #handleOnly: boolean
  /** The host owns the accessibility semantics; see `SequenceReorderOptions.semantics`. */
  protected readonly presentational: boolean
  #drag: { readonly id: ID; readonly pointerID: number; readonly revision: number } | null = null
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
  #cohort: { readonly ids: readonly ID[]; readonly members: ReadonlySet<ID> } | undefined
  #interaction: ReorderInteractionSnapshot<ID> = Object.freeze({ sourceID: null, input: null, target: null, allowed: false, clientPoint: null })
  #proposal: Event | null = null
  #preview: Result<State> | undefined
  #keyboard: { readonly id: ID; state: State } | undefined
  readonly #blur = (): void => { this.cancelInteraction() }
  readonly #visibility = (): void => { if (this.#root?.ownerDocument?.hidden) this.cancelInteraction() }
  readonly #focusout = (event: FocusEvent): void => {
    const item = this.#keyboard && this.elements.get(this.#keyboard.id)
    if (item && (!event.relatedTarget || !item.contains(event.relatedTarget as Node))) this.cancelInteraction()
  }
  #sourceFeedback: DOMAttributeBinding | undefined
  #dropFeedback: DOMAttributeBinding | undefined
  #clearingDrag = false
  protected get draggedID(): ID | null { return this.#drag?.id ?? null }
  protected get interactionDisabled(): boolean { return this.#disabled }

  protected constructor(
    options: ReorderHostOptions<ID> & Pick<SequenceReorderOptions<ID>, 'semantics' | 'activationDistance' | 'itemRect'>,
    runtime: SemanticController<State, Event, unknown>,
    managed = false,
    readOnly?: boolean,
    onKeyboardFocus?: ReorderKeyboardFocus<ID, State>,
  ) {
    this.#root = options.root
    this.#bindings = managed ? new Map() : undefined
    this.orientation = options.orientation ?? 'vertical'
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
            if (!this.#active || !this.captureCohort(id)) return
            this.#keyboard = { id, state: this.runtime.getSnapshot().state }
            try { this.publish('start', id, 'keyboard', null, null) }
            catch (error) { try { this.clearDrag() } catch { /* Preserve callback failure. */ } throw error }
          }
          return
        }
        if (this.#keyboard?.id === id && (event.key.startsWith('Arrow') || event.key === 'Home' || event.key === 'End')) {
          try { this.handleKeyboard(id, event) }
          catch (error) { try { this.clearDrag() } catch { /* Preserve policy or callback failure. */ } throw error }
          event.preventDefault(); return
        }
      }
      if (event.altKey && this.#keyboard) this.cancelInteraction()
      if (this.#active && id !== null && this.moveOrigin(event.target, this.elements.get(id)!, false)
        && this.handleKeyboard(id, event)) event.preventDefault()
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
        item.focus({ preventScroll: true })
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
        if (this.runtime.getSnapshot().revision !== drag.revision) { this.clearDrag(); return }
        const target = this.resolveDrop(event)
        if (!this.#active || this.#drag !== drag) return
        if (this.#bindings && this.runtime.getSnapshot().revision !== drag.revision) { this.clearDrag(); return }
        if (sameDropTarget(this.#target, target)) {
          this.publish('preview', drag.id, 'pointer', this.#interaction.target, { x: event.clientX, y: event.clientY }, this.#interaction.allowed)
          return
        }
        this.#target = target
        const drop = target === null || (target.kind === 'item' && target.id === drag.id) ? null : this.dropEvent(drag.id, target)
        const proposal = drop === null ? null : this.batchProposal(drop, this.runtime.getSnapshot().state)
        this.#proposal = proposal; this.#preview = undefined
        const allowed = proposal !== null && this.admitProposal(proposal)
        if (!this.#active || this.#drag !== drag) return
        this.publish('preview', drag.id, 'pointer', proposal === null ? null : this.destination(proposal), { x: event.clientX, y: event.clientY }, allowed)
        if (this.#bindings) {
          const previous = this.#dropFeedback; this.#dropFeedback = undefined; previous?.disconnect()
          if (!this.#active || this.#drag !== drag || this.#target !== target) return
          const feedback = target === null ? null : this.feedback(drag.id, target, allowed)
          if (!feedback || !this.#active || this.#drag !== drag || this.#target !== target) return
          const binding = this.#dropFeedback = createDOMAttributeBinding(feedback.element)
          binding.apply({ 'data-sectile-reorder-drop': feedback.position,
            'data-sectile-reorder-drop-axis': feedback.axis, 'data-sectile-reorder-drop-allowed': String(feedback.allowed) })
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
      this.listeners.add(this.root, 'lostpointercapture', this.#pointercancel)
      this.listeners.add(this.root, 'focusout', this.#focusout)
      this.root.ownerDocument?.addEventListener?.('visibilitychange', this.#visibility)
      this.root.ownerDocument?.defaultView?.addEventListener?.('blur', this.#blur)
    } catch (error) { try { DOMReorderHost.prototype.disconnect.call(this) } catch { /* Preserve acquisition failure. */ } throw error }
  }

  protected abstract handleKeyboard(id: ID, event: KeyboardEvent): boolean
  protected abstract dropEvent(id: ID, target: DropTarget<ID>): Event | null
  protected abstract reducePreview(state: State, event: Event): Result<State>
  protected abstract admitProposal(event: Event): boolean
  protected abstract destination(event: Event): TreeReorderDropTarget<ID>
  protected abstract normalizeCohort(ids: readonly ID[], state: State): readonly ID[] | null
  protected abstract moveCohort(ids: readonly ID[], target: TreeReorderDropTarget<ID>, state: State): Event
  public abstract handleEvent(event: Event): boolean
  protected abstract projectItem(element: HTMLElement, id: ID): void
  protected feedback(_id: ID, _target: DropTarget<ID>, _allowed: boolean): DropFeedback | null { return null }
  /** Moves focus for an unmodified key; returns whether the layout consumed the key. */
  protected navigate(_id: ID, _event: KeyboardEvent): boolean { return false }
  protected notifyUpdate(): void { if (this.#active) this.#onUpdate?.() }

  protected keyboardState(): State { return this.#keyboard?.state ?? this.runtime.getSnapshot().state }
  protected keyboardStep(event: Event): boolean {
    const session = this.#keyboard
    if (!session) return this.handleEvent(event)
    event = this.batchProposal(event, session.state)
    const result = this.reducePreview(session.state, event)
    if (!this.#active || this.#keyboard !== session) return false
    if (!result.ok) {
      this.#proposal = event; this.#preview = result
      this.publish('preview', session.id, 'keyboard', this.destination(event), null, false)
      return false
    }
    session.state = result.value; this.#proposal = event; this.#preview = result
    this.publish('preview', session.id, 'keyboard', this.destination(event), null, true)
    return true
  }

  private captureCohort(primary: ID): boolean {
    const before = this.runtime.getSnapshot()
    const selected = this.#getSourceIDs?.(primary)
    if (!this.#active || this.runtime.getSnapshot().revision !== before.revision || !this.elements.has(primary)
      || this.#drag !== null || this.#keyboard !== undefined) return false
    if (selected === undefined) return true
    if (!Array.isArray(selected)) return false
    // A disabled or fixed item stays in place, so it does not travel with a selection either.
    const movable = selected.filter((id) => {
      const item = this.elements.get(id)
      return id === primary || (item?.getAttribute?.('aria-disabled') !== 'true' && !isFixedItem(item))
    })
    if (movable.length < 2 || !movable.includes(primary)) return true
    const ids = this.normalizeCohort(movable, before.state)
    if (ids === null) return false
    if (ids.length > 1 || ids[0] !== primary) this.#cohort = { ids, members: new Set(ids) }
    return true
  }

  protected isCohortMember(id: ID): boolean { return this.#cohort?.members.has(id) === true }
  protected get hasCohort(): boolean { return this.#cohort !== undefined }

  protected unselectedSibling(order: Sequence<ID>, start: number, step: 1 | -1 = 1): ID | null {
    let id = order.at(start)
    for (let index = start; id !== null && this.isCohortMember(id);) {
      index += step
      id = order.at(index)
    }
    return id
  }

  private batchProposal(event: Event, state: State): Event {
    const cohort = this.#cohort
    return cohort === undefined ? event : this.moveCohort(cohort.ids, this.destination(event), state)
  }
  public getInteractionSnapshot(): ReorderInteractionSnapshot<ID> { return this.#interaction }
  public getPreviewState(): Result<State> {
    if (!this.#active) return failResult('transition-rejection', 'invalid-boundary', 'Reorder connection is disconnected.')
    if (this.#proposal === null || !this.#interaction.allowed) return { ok: true, value: this.runtime.getSnapshot().state }
    if (this.#preview !== undefined) return this.#preview
    const interaction = this.#interaction, proposal = this.#proposal
    const result = this.reducePreview(this.runtime.getSnapshot().state, proposal)
    if (!this.#active || this.#interaction !== interaction || this.#proposal !== proposal) return failResult('transition-rejection', 'invalid-boundary', 'Reorder preview was retired during policy evaluation.')
    return this.#preview = result
  }
  public cancelInteraction(): void { this.clearDrag() }
  public refreshDropTarget(): void {
    const drag = this.#drag, point = this.#interaction.clientPoint, root = this.#root
    if (!this.#active || !drag || !point || !root) return
    this.#target = null
    this.#pointermove({ pointerId: drag.pointerID, clientX: point.x, clientY: point.y,
      target: root.ownerDocument?.elementFromPoint?.(point.x, point.y) ?? root })
  }
  private publish(type: ReorderInteractionChange<ID>['type'], sourceID: ID, input: 'pointer' | 'keyboard',
    target: TreeReorderDropTarget<ID> | null, clientPoint: ReorderInteractionSnapshot<ID>['clientPoint'], allowed = false): void {
    const interaction = this.#interaction = Object.freeze({ sourceID, input, target: target === null ? null : Object.freeze(target), allowed,
      ...(this.#cohort === undefined ? {} : { sourceIDs: this.#cohort.ids }),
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
    const interaction = this.#interaction, event = this.#proposal
    const revision = this.runtime.getSnapshot().revision
    const source = interaction.sourceID === null ? undefined : this.elements.get(interaction.sourceID)
    const keyboardOrigin = interaction.input === 'keyboard' && interaction.sourceID !== null
      ? this.captureKeyboardOrigin(interaction.sourceID) : undefined
    const target = this.#target
    const valid = this.#keyboard !== undefined || (this.#drag !== null && this.#drag.revision === this.runtime.getSnapshot().revision)
    this.clearDrag(false)
    if (!this.#active || interaction.sourceID === null) return
    if (!valid || this.runtime.getSnapshot().revision !== revision || this.elements.get(interaction.sourceID) !== source
      || !interaction.allowed || event === null || (target !== null && this.dropEvent(interaction.sourceID, target) === null)) {
      this.finish('cancel', interaction); return
    }
    const previous = this.runtime.getSnapshot().state
    let ok: boolean
    try { ok = this.handleEvent(event) }
    catch (error) { try { this.finish('cancel', interaction) } catch { /* Preserve order callback failure. */ } throw error }
    if (!this.#active) return
    this.finish(ok ? 'commit' : 'cancel', interaction, ok ? this.runtime.getSnapshot().state !== previous : undefined)
    if (ok && this.#interaction.sourceID === null) {
      if (interaction.input === 'keyboard') this.focusKeyboard(interaction.sourceID, keyboardOrigin)
      else this.focus(interaction.sourceID)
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
    const focused = item?.ownerDocument.activeElement
    return item && focused && item.contains(focused) ? { item, focused, state: this.runtime.getSnapshot().state } : undefined
  }

  protected focusKeyboard(id: ID, origin: ReorderKeyboardOrigin<State> | undefined): void {
    if (this.#onKeyboardFocus === undefined) this.focus(id)
    else if (this.#active && origin) this.#onKeyboardFocus(id, origin.item, origin.focused, origin.state)
  }

  protected focus(id: ID): void {
    const element = this.elements.get(id)
    if (this.#bindings) {
      if (!this.#active || !element) return
      this.#focusRecipient = { id, element }; if (this.#focusQueued) return; this.#focusQueued = true
      queueMicrotask(this.#flushFocus)
      return
    }
    queueMicrotask(() => {
      if (!this.#active || element === undefined || this.elements.get(id) !== element) return
      const target = this.presentational ? element.querySelector<HTMLElement>('[data-sectile-reorder-handle]') ?? element : element
      target.focus()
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
  protected resolveDrop(event: PointerLocation): DropTarget<ID> | null {
    const id = this.resolveTarget(event.target) ?? this.nearest(event)
    return id === null ? null : this.itemTarget(id, event)
  }
  protected itemTarget(id: ID, event: PointerLocation, axis = this.orientation, element = this.elements.get(id)): ItemTarget<ID> | null {
    if (!element) return null; const rect = this.rectOf(element)
    return { kind: 'item', id, before: axis === 'horizontal' ? event.clientX < rect.left + rect.width / 2 : event.clientY < rect.top + rect.height / 2 }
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

  private nearest(event: PointerLocation): ID | null {
    const horizontal = this.orientation === 'horizontal'
    const along = horizontal ? event.clientX : event.clientY, across = horizontal ? event.clientY : event.clientX
    // Items that wrap onto several lines share an axis but not a line: the pointer's line decides first, then the place along it.
    let nearest: { readonly id: ID; readonly lane: number; readonly distance: number } | null = null
    for (const [id, element] of this.elements) {
      const rect = this.rectOf(element)
      const start = horizontal ? rect.top : rect.left, size = horizontal ? rect.height : rect.width
      const lane = Math.max(start - across, across - (start + size), 0)
      const midpoint = horizontal ? rect.left + rect.width / 2 : rect.top + rect.height / 2
      const distance = Math.abs(along - midpoint)
      if (nearest === null || lane < nearest.lane - 0.5 || (lane <= nearest.lane + 0.5 && distance < nearest.distance)) nearest = { id, lane, distance }
    }
    return nearest?.id ?? null
  }

  #startPointerDrag(id: ID, item: HTMLElement, origin: HTMLElement, pointerID: number, x: number, y: number): void {
    origin.focus({ preventScroll: true })
    if (!this.#active || this.elements.get(id) !== item || (origin !== item && !item.contains(origin)) || this.#drag !== null || this.#clearingDrag) return
    if (!this.captureCohort(id) || !this.#active || this.elements.get(id) !== item) return
    const drag = this.#drag = { id, pointerID, revision: this.runtime.getSnapshot().revision }
    this.#target = { kind: 'item', id, before: true }
    try {
      this.root.setPointerCapture?.(pointerID)
      if (this.#bindings && this.#active && this.#drag === drag) {
        if (this.runtime.getSnapshot().revision !== drag.revision) { this.clearDrag(); return }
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
    this.#keyboard = undefined; this.#proposal = null; this.#preview = undefined; this.#cohort = undefined
    this.#interaction = Object.freeze({ sourceID: null, input: null, target: null, allowed: false, clientPoint: null })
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
  extends DOMReorderHost<ID, SequenceReorderState<ID>, SequenceReorderEvent<ID>>
  implements SequenceReorderConnection<ID> {
  readonly #scope: { onOrderChange: SequenceReorderOptions<ID>['onOrderChange']; readonly direction: ReadingDirection }
  public constructor(
    options: SequenceReorderOptions<ID>,
    runtime: SemanticController<SequenceReorderState<ID>, SequenceReorderEvent<ID>, unknown>,
    scope: { onOrderChange: SequenceReorderOptions<ID>['onOrderChange']; readonly direction: ReadingDirection },
  ) { super(options, runtime); this.#scope = scope }
  /** A horizontal right-to-left sequence reads its items from the right edge. */
  get #reversed(): boolean { return this.orientation === 'horizontal' && this.#scope.direction === 'rtl' }
  protected override itemTarget(id: ID, event: PointerLocation, axis = this.orientation, element = this.elements.get(id)): ItemTarget<ID> | null {
    const target = super.itemTarget(id, event, axis, element)
    return target && this.#reversed && axis === 'horizontal' ? { ...target, before: !target.before } : target
  }
  public override disconnect(): void { this.#scope.onOrderChange = undefined; super.disconnect() }
  public getSnapshot(): RevisionSnapshot<SequenceReorderState<ID>> { return this.runtime.getSnapshot() }
  public syncOrder(ids: readonly ID[]): Result<RevisionSnapshot<SequenceReorderState<ID>>> {
    if (!this.active) return failResult('construction', 'invalid-boundary', 'Reorder connection is disconnected.')
    const result = this.runtime.replace(tryCreateSequenceReorderState(ids))
    if (result.ok) { this.cancelInteraction(); this.refresh() }
    return result
  }
  public handleEvent(event: SequenceReorderEvent<ID>): boolean {
    if (!this.active) return false
    const previous = this.getSnapshot().state
    return this.updated(this.runtime.handle(event).ok, previous)
  }
  protected handleKeyboard(id: ID, event: KeyboardEvent): boolean {
    if ((!event.altKey && this.getInteractionSnapshot().input !== 'keyboard') || event.ctrlKey || event.metaKey) return false
    const order = getSequenceReorderOrder(this.keyboardState())
    const index = order.indexOf(id)
    if (index === null) return false
    const previous = this.unselectedSibling(order, index - 1, -1)
    const next = this.unselectedSibling(order, index + 1)
    let semantic: SequenceReorderEvent<ID> | null = null
    if (event.key === 'Home') semantic = { type: 'move-to-start', id }
    else if (event.key === 'End') semantic = { type: 'move-to-end', id }
    else {
      const backward = event.key === 'ArrowUp' || event.key === (this.#reversed ? 'ArrowRight' : 'ArrowLeft')
      const forward = event.key === 'ArrowDown' || event.key === (this.#reversed ? 'ArrowLeft' : 'ArrowRight')
      if (backward && previous !== null) semantic = { type: 'move-before', id, targetID: previous }
      else if (forward && next !== null) semantic = { type: 'move-after', id, targetID: next }
    }
    if (semantic === null) return false
    const ok = this.keyboardStep(semantic)
    if (ok) this.focus(id)
    return ok
  }
  protected dropEvent(id: ID, target: DropTarget<ID>): SequenceReorderEvent<ID> | null {
    if (target.kind !== 'item' || target.id === id || !getSequenceReorderOrder(this.getSnapshot().state).contains(target.id)) return null
    return { type: target.before ? 'move-before' : 'move-after', id, targetID: target.id }
  }
  protected reducePreview(state: SequenceReorderState<ID>, event: SequenceReorderEvent<ID>): Result<SequenceReorderState<ID>> {
    const result = applySequenceReorderEvent(state, event)
    return result.ok ? { ok: true, value: result.value.state } : result
  }
  protected admitProposal(event: SequenceReorderEvent<ID>): boolean {
    const order = getSequenceReorderOrder(this.getSnapshot().state)
    if (event.type === 'move-items') return event.beforeID === null || order.contains(event.beforeID)
    return order.indexOf(event.id) !== null && (!('targetID' in event) || order.indexOf(event.targetID) !== null)
  }
  protected destination(event: SequenceReorderEvent<ID>): TreeReorderDropTarget<ID> {
    if (event.type === 'move-items') return { parentID: null, beforeID: event.beforeID }
    const order = getSequenceReorderOrder(this.keyboardState())
    let beforeID = event.type === 'move-to-end' ? null : event.type === 'move-to-start' ? order.at(0)
      : event.type === 'move-before' ? event.targetID : order.at(order.indexOf(event.targetID)! + 1)
    if (beforeID === event.id) beforeID = order.at(order.indexOf(event.id)! + 1)
    return { parentID: null, beforeID }
  }
  protected normalizeCohort(ids: readonly ID[], state: SequenceReorderState<ID>): readonly ID[] | null {
    return getSequenceReorderCohort(state, ids)
  }
  protected moveCohort(ids: readonly ID[], target: TreeReorderDropTarget<ID>, state: SequenceReorderState<ID>): SequenceReorderEvent<ID> {
    const order = getSequenceReorderOrder(state)
    const before = target.beforeID ?? null
    const index = before === null ? null : order.indexOf(before)
    return { type: 'move-items', ids, beforeID: index === null ? before : this.unselectedSibling(order, index) }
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

class DOMTreeReorder<ID extends StableID>
  extends DOMReorderHost<ID, TreeReorderState<ID>, TreeReorderEvent<ID>>
  implements TreeReorderConnection<ID> {
  readonly #targets = new Map<HTMLElement, PositionTarget<ID>>()
  #targetOwners = new WeakMap<HTMLElement, PositionTarget<ID>>()
  readonly #scope: TreeRuntimeScope<ID>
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
    options: TreeReorderOptions<ID>,
    runtime: SemanticController<TreeReorderState<ID>, TreeReorderEvent<ID>, unknown>,
    scope: TreeRuntimeScope<ID>,
  ) {
    super(options, runtime, scope.columns, options.readOnly, options.onKeyboardFocus); this.#scope = scope
    if (!scope.columns) {
      try { this.listeners.add(this.root, 'focusin', this.#focusin) }
      catch (error) { try { super.disconnect() } catch { /* Preserve acquisition failure. */ } throw error }
    }
  }
  public getSnapshot(): RevisionSnapshot<TreeReorderState<ID>> { return this.runtime.getSnapshot() }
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
    let target: ID | null
    if (event.key === 'ArrowDown') target = this.#registered(order, index + 1, 1)
    else if (event.key === 'ArrowUp') target = this.#registered(order, index - 1, -1)
    else if (event.key === 'Home') target = this.#registered(order, 0, 1)
    else if (event.key === 'End') target = this.#registered(order, order.size - 1, -1)
    // Every node stays expanded, so Right enters the first child and Left returns to the parent.
    else if (event.key === 'ArrowRight') target = tree.childrenOf(id)?.at(0) ?? null
    else if (event.key === 'ArrowLeft') target = tree.parentOf(id)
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
  public syncOrder(nodes: readonly TreeNodeInput<ID>[]): Result<RevisionSnapshot<TreeReorderState<ID>>> {
    if (!this.active || this.#scope.reducing) return failResult('construction', 'invalid-boundary', 'Reorder connection is unavailable during disposal or policy evaluation.')
    const result = this.runtime.replace(tryCreateTreeReorderState(nodes, this.#scope.columns ? { maxDepth: 1 } : undefined))
    if (result.ok) {
      this.cancelInteraction()
      if (this.#scope.columns) {
        this.clearDrag(); const tree = getTreeReorderHierarchy(result.value.state)
        for (const [id, element] of this.elements) if (!tree.has(id)) this.removeItem(element)
      }
      for (const [element, target] of this.#targets) if (!this.validTarget(target)) this.removeDropTarget(element)
      this.refresh()
    }
    return result
  }
  public handleEvent(event: TreeReorderEvent<ID>): boolean {
    if (!this.active || this.#scope.reducing) return false
    const previous = this.getSnapshot().state
    const accepted = this.runtime.handle(event).ok
    if (this.active && this.#scope.columns && this.getSnapshot().state !== previous) this.clearDrag()
    return this.updated(accepted, previous)
  }
  protected handleKeyboard(id: ID, event: KeyboardEvent): boolean {
    if ((!event.altKey && this.getInteractionSnapshot().input !== 'keyboard') || event.ctrlKey || event.metaKey) return false
    const tree = getTreeReorderHierarchy(this.keyboardState())
    if (!tree.has(id)) return false
    const focusID = id
    id = this.movingRoot(id, tree)
    const parentID = tree.parentOf(id)
    const siblings = parentID === null ? tree.roots : tree.childrenOf(parentID)!
    const index = siblings.indexOf(id)!
    const previous = this.unselectedSibling(siblings, index - 1, -1)
    const next = this.unselectedSibling(siblings, index + 1)
    const afterNext = next === null ? null : siblings.at(siblings.indexOf(next)! + 1)
    let semantic: TreeReorderEvent<ID> | null = null
    if (this.#scope.columns) {
      if (event.isComposing || event.shiftKey) return false
      if (event.key === 'Home') semantic = { type: 'move-node', id, parentID, beforeID: siblings.at(0) }
      else if (event.key === 'End') semantic = { type: 'move-node', id, parentID, beforeID: null }
      else if (parentID !== null && event.key === 'ArrowUp' && previous !== null) semantic = { type: 'move-node', id, parentID, beforeID: previous }
      else if (parentID !== null && event.key === 'ArrowDown' && next !== null) semantic = { type: 'move-node', id, parentID, beforeID: afterNext }
      else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        const forward = (event.key === 'ArrowRight') !== (this.#scope.direction === 'rtl')
        const column = parentID ?? id, columnIndex = tree.roots.indexOf(column)!
        const destination = this.unselectedSibling(tree.roots, columnIndex + (forward ? 1 : -1), forward ? 1 : -1)
        if (destination !== null) semantic = parentID === null
          ? { type: 'move-node', id, parentID: null, beforeID: forward ? tree.roots.at(tree.roots.indexOf(destination)! + 1) : destination }
          : { type: 'move-node', id, parentID: destination, beforeID: null }
      }
      if (semantic === null) return false
      const origin = this.getInteractionSnapshot().input === 'keyboard' ? undefined : this.captureKeyboardOrigin(focusID)
      const accepted = this.keyboardStep(semantic)
      if (accepted) this.focusKeyboard(focusID, origin)
      return accepted
    }
    if (event.key === 'Home') semantic = { type: 'move-node', id, parentID, beforeID: siblings.at(0) }
    else if (event.key === 'End') semantic = { type: 'move-node', id, parentID, beforeID: null }
    else if (event.key === 'ArrowUp' && previous !== null) semantic = { type: 'move-node', id, parentID, beforeID: previous }
    else if (event.key === 'ArrowDown' && next !== null) semantic = { type: 'move-node', id, parentID, beforeID: afterNext }
    else if (event.key === 'ArrowRight' && previous !== null) semantic = { type: 'move-node', id, parentID: previous, beforeID: null }
    else if (event.key === 'ArrowLeft' && parentID !== null) {
      const grandparentID = tree.parentOf(parentID)
      const parentSiblings = grandparentID === null ? tree.roots : tree.childrenOf(grandparentID)!
      semantic = { type: 'move-node', id, parentID: grandparentID, beforeID: parentSiblings.at(parentSiblings.indexOf(parentID)! + 1) }
    }
    if (semantic === null) return false
    const origin = this.getInteractionSnapshot().input === 'keyboard' ? undefined : this.captureKeyboardOrigin(focusID)
    const ok = this.keyboardStep(semantic)
    if (ok) this.focusKeyboard(focusID, origin)
    return ok
  }
  protected reducePreview(state: TreeReorderState<ID>, event: TreeReorderEvent<ID>): Result<TreeReorderState<ID>> {
    if (!this.active || this.#scope.reducing) return failResult('transition-rejection', 'invalid-boundary', 'Reorder connection is unavailable.')
    this.#scope.reducing = true
    try {
      const result = applyTreeReorderEvent(state, event, this.#scope.policies)
      return !this.active ? failResult('transition-rejection', 'invalid-boundary', 'Reorder connection is disconnected.')
        : result.ok ? { ok: true, value: result.value.state } : result
    } finally { this.#scope.reducing = false }
  }
  protected admitProposal(event: TreeReorderEvent<ID>): boolean {
    if (event.type === 'move-node') return this.canMove(event.id, event)
    if (!this.active || this.#scope.reducing) return false
    this.#scope.reducing = true
    try {
      const allowed = canMoveTreeReorderNodes(this.getSnapshot().state, event, this.#scope.policies)
      return this.active && allowed
    } finally { this.#scope.reducing = false }
  }
  protected normalizeCohort(ids: readonly ID[], state: TreeReorderState<ID>): readonly ID[] | null {
    return getTreeReorderCohort(state, ids)
  }
  protected moveCohort(ids: readonly ID[], target: TreeReorderDropTarget<ID>, state: TreeReorderState<ID>): TreeReorderEvent<ID> {
    const tree = getTreeReorderHierarchy(state)
    const siblings = target.parentID === null ? tree.roots : tree.childrenOf(target.parentID)
    const before = target.beforeID ?? null
    const index = before === null ? null : siblings?.indexOf(before)
    const beforeID = index == null || siblings == null ? before : this.unselectedSibling(siblings, index)
    return { type: 'move-nodes', ids, parentID: target.parentID, beforeID }
  }
  private movingRoot(id: ID, tree: Tree<ID>): ID {
    if (!this.hasCohort) return id
    for (let current: ID | null = id; current !== null; current = tree.parentOf(current)) {
      if (this.isCohortMember(current)) return current
    }
    return id
  }
  protected destination(event: TreeReorderEvent<ID>): TreeReorderDropTarget<ID> { return { parentID: event.parentID, beforeID: event.beforeID ?? null } }
  protected dropEvent(id: ID, target: DropTarget<ID>): Extract<TreeReorderEvent<ID>, { type: 'move-node' }> | null {
    if (target.kind === 'position') {
      if (this.#targets.get(target.element) !== target) return null
      return { type: 'move-node', id, parentID: target.parentID, beforeID: target.beforeID }
    }
    const targetID = target.id, before = target.before
    const tree = getTreeReorderHierarchy(this.getSnapshot().state)
    id = this.movingRoot(id, tree)
    if (!tree.has(targetID)) return null
    if (this.#scope.columns && tree.parentOf(id) !== null && tree.parentOf(targetID) === null) {
      return { type: 'move-node', id, parentID: targetID, beforeID: null }
    }
    const parentID = tree.parentOf(targetID)
    const siblings = parentID === null ? tree.roots : tree.childrenOf(parentID)!
    const index = siblings.indexOf(targetID)!
    const next = siblings.at(index + 1)
    return {
      type: 'move-node',
      id,
      parentID,
      beforeID: before ? targetID : next === id ? siblings.at(index + 2) : next,
    }
  }
  protected override feedback(id: ID, target: DropTarget<ID>, allowed: boolean): DropFeedback | null {
    if (target.kind === 'item' && target.id === id) return null
    const event = this.dropEvent(id, target), element = target.kind === 'position' ? target.element : this.elements.get(target.id)
    if (!event || !element) return null
    const tree = getTreeReorderHierarchy(this.getSnapshot().state)
    const position = target.kind === 'position' ? target.beforeID === null ? 'inside' : 'before'
      : event.parentID === target.id ? 'inside' : target.before ? 'before' : 'after'
    return { element, position, axis: tree.parentOf(id) === null ? 'horizontal' : this.orientation, allowed }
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
    if (!this.#scope.columns && this.#targets.size === 0) return super.resolveDrop(event)
    const root = this.root
    const hit = this.#scope.columns && root.ownerDocument.elementFromPoint ? root.ownerDocument.elementFromPoint(event.clientX, event.clientY) : event.target
    if (!this.active || !hit || (this.#scope.columns && !root.contains(hit as Node)) || !this.active) return null
    let id = this.resolveTarget(hit)
    const zone = findDelegatedIdentity(hit, this.root, this.#targetOwners) ?? this.#targets.get(this.root)
    const tree = getTreeReorderHierarchy(this.getSnapshot().state), moving = this.draggedID
    if (this.#scope.columns && moving !== null && tree.parentOf(moving) === null) {
      const column = id === null ? zone?.parentID ?? null : tree.parentOf(id) ?? id
      if (column === null) return zone ?? null
      const target = this.itemTarget(column, event, 'horizontal', this.elements.get(column) ?? zone?.element)
      return target && this.#scope.direction === 'rtl' ? { ...target, before: !target.before } : target
    }
    if (zone && (id === null || !zone.element.contains(this.elements.get(id) ?? null))) return zone
    return id === null ? zone ?? null : this.itemTarget(id, event)
  }
  public override disconnect(): void {
    retireTreeScope(this.#scope); this.#targets.clear(); this.#targetOwners = new WeakMap()
    this.#tabStop = undefined; this.#focusedID = null
    super.disconnect()
  }
}

function sameIDs<ID extends StableID>(left: readonly ID[], right: readonly ID[]): boolean {
  return left.length === right.length && left.every((id, index) => id === right[index])
}

function sameNodes<ID extends StableID>(left: readonly TreeNodeInput<ID>[], right: readonly TreeNodeInput<ID>[]): boolean {
  return left.length === right.length && left.every((node, index) => node.id === right[index]?.id && node.parentID === right[index]?.parentID)
}
