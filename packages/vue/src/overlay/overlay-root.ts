/**
 * The root and content behavior of one overlay family: controlled state, connection scheduling, layer host and
 * parent, availability, presentation and open-change publication. Families own their parts and rendering.
 */
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  shallowRef,
  watch,
  type ComputedRef,
  type Ref,
  type ShallowRef,
} from 'vue'
import { replaceConnection } from '@sectile/dom/connection'
import type { TooltipGroup } from '@sectile/dom/tooltip'
import type { PopoverHover, PopupTriggerConnection, PopupTriggerOptions } from '@sectile/dom/popover'
import { anchorElementOf } from '../internal/anchor-element.js'
import { positionSources, readPositionOptions, type ResolvedPositionProps } from '../internal/position-options.js'
import type { AnchorElement, PopupAnchorPositionedHandler, PositionStrategy } from '@sectile/dom/position'
import type { AnchoredPositionOptions, AnchorHiddenPolicy } from '@sectile/dom/popover'
import { readPopupOpenIntent, requestOpenChange } from '@sectile/dom/dialog'
import type { DOMLayerPresentationSnapshot, DOMLayerPresentationListener, DOMLayerPresentationSubscription, DOMLayerReparentErrorCode } from '@sectile/dom/dialog'
import type { PopupBehaviorErrorCode, PopupBehaviorOptions, PopupDismissalOptions } from '@sectile/dom/dialog'
import type {
  LayerCloseReason, PopupEventCause, PopupInputMethod, PopupOpenChangeHandler, PopupOpenChangeRequestDetails,
  PopupOpenChangeRequestHandler,
} from '@sectile/dom/dialog'
import type { PopupPositionOptions } from '@sectile/dom/popover'
import type { DrawerGestureErrorCode, DrawerGestureOptions } from '@sectile/dom/drawer'
import { failResult, SectileResultError, unwrap, type Result } from '@sectile/core/result'
import type { LayerHostConnection, LayerReservation } from '@sectile/dom/layer-host'
import { provideHostActive, provideHostLayerParent, useHostActive, useHostDirection, useHostID,useHostLayer, useHostLayerParent, useHostPopup } from '../host-provider.js'
import { usePresence } from '../presence/presence.js'
import { useControlledStateInvariant } from '../internal/controlled-state.js'
import { isFocusDropped } from '../internal/focus.js'
import { providePortalMove } from '../internal/portal-move.js'
import type { EdgePlacement, PlacementErrorCode, PlacementOptions, SwipeToDismiss } from '@sectile/dom/placement'
import type { CreateInlinePresentation } from './inline-presentation.js'
import type { CreateSheet } from './sheet.js'

export interface PopupConnection {
  getActive(): boolean
  suspend(): void
  resume(): void
  getSnapshot(): { readonly revision: number }
  getLayerOrder(): number | null
  subscribeLayerPresentation(listener: DOMLayerPresentationListener): DOMLayerPresentationSubscription
  completeLayerExit(generation: number): Result<void, string>
  syncLayerHost(host: LayerHostConnection | undefined): Result<void, string>
  syncLayerParent(parent: HTMLElement | null): Result<void, DOMLayerReparentErrorCode>
  syncDismissal(options: PopupDismissalOptions): Result<void, string>
  /** Absent where the family has no modality, focus or naming options. */
  syncBehavior?(options: PopupBehaviorOptions): Result<void, PopupBehaviorErrorCode>
  /** Absent where the family makes a new connection for it. */
  syncDisabled?(disabled: boolean): Result<void>
  syncGesture?(options: DrawerGestureOptions): Result<void, DrawerGestureErrorCode>
  syncPosition?(options: PopupPositionOptions): void
  /** Absent where the family keeps the placement it was made with. */
  syncPlacement?(placement: EdgePlacement | null, options?: PlacementOptions): Result<void, PlacementErrorCode>
  syncControlledValue(open: boolean): { readonly ok: boolean }
  handleEvent(event: 'open' | 'close' | 'toggle', cause?: PopupEventCause): boolean
  refresh(): void
  /** Whether focus is in the popup. Present with `focusCurrent`, where changed options can take the focused item away. */
  holdsFocus?(): boolean
  /** Focuses the current item of the open popup. */
  focusCurrent?(): void
  prepareMove(): void
  completeMove(restoreFocus?: boolean): void
  disconnect(): void
}

type PopupLayerOperation =
  | 'getActive' | 'suspend' | 'resume' | 'getSnapshot' | 'getLayerOrder' | 'subscribeLayerPresentation' | 'completeLayerExit'
  | 'syncLayerHost' | 'syncLayerParent' | 'syncDismissal' | 'prepareMove' | 'completeMove'

/** What the overlay root asks of every popup alike, for a family that answers the rest in a way of its own. */
export function relayPopupLayer(connection: Pick<PopupConnection, PopupLayerOperation>): Pick<PopupConnection, PopupLayerOperation> {
  return {
    getActive: () => connection.getActive(),
    suspend: () => { connection.suspend() },
    resume: () => { connection.resume() },
    getSnapshot: () => connection.getSnapshot(),
    getLayerOrder: () => connection.getLayerOrder(),
    subscribeLayerPresentation: (listener) => connection.subscribeLayerPresentation(listener),
    completeLayerExit: (generation) => connection.completeLayerExit(generation),
    syncLayerHost: (host) => connection.syncLayerHost(host),
    syncLayerParent: (parent) => connection.syncLayerParent(parent),
    syncDismissal: (dismissal) => connection.syncDismissal(dismissal),
    prepareMove: () => { connection.prepareMove() },
    completeMove: (restoreFocus) => { connection.completeMove(restoreFocus) },
  }
}

export interface PopupFactoryOptions extends AnchoredPositionOptions {
  readonly openDelay?: number
  readonly closeDelay?: number
  readonly group?: TooltipGroup
  readonly hover?: PopoverHover
  readonly triggerConnection?: PopupTriggerConnection
  readonly root: HTMLElement
  readonly trigger?: AnchorElement
  readonly anchor?: AnchorElement
  readonly arrow?: HTMLElement
  readonly overlay?: HTMLElement
  readonly handle?: HTMLElement
  /** The element inside the surface that carries the popup's role, where the family separates the two. */
  readonly list?: HTMLElement
  readonly open?: boolean
  readonly defaultOpen?: boolean
  readonly disabled?: boolean
  readonly modal?: boolean
  readonly label?: string
  readonly labelledBy?: string
  readonly describedBy?: string
  /** The element that takes the focus on opening. One inside the overlay needs no reference: mark it with `autofocus`. */
  readonly initialFocus?: HTMLElement
  readonly autoFocus?: boolean
  readonly restoreFocus?: boolean
  readonly restoreFocusTarget?: AnchorElement
  readonly trapFocus?: boolean
  readonly closeOnEscape?: boolean
  readonly closeOnInteractOutside?: boolean
  readonly closeOnFocusLeave?: boolean
  readonly interactOutsideExclusions?: readonly HTMLElement[]
  readonly onOpenChangeRequest?: PopupOpenChangeRequestHandler
  readonly onAnchorPositioned?: PopupAnchorPositionedHandler
  readonly swipeToDismiss?: boolean
  readonly swipeThreshold?: number
  readonly swipeVelocityThreshold?: number
  readonly onOpenChange: PopupOpenChangeHandler
  readonly onUpdate: () => void
  readonly manageVisibility?: boolean
  readonly retainExit?: boolean
  readonly layerHost?: LayerHostConnection
  readonly reservation?: LayerReservation
  readonly position?: boolean
}

/** What the shared behavior needs to know of a family. */
export interface OverlayRootConfig {
  readonly scope: string
  /** `focus-hover` describes its trigger and takes no focus (Tooltip only). */
  readonly triggerMode: 'click' | 'focus-hover'
  readonly positioned?: boolean
  readonly directional?: boolean
  readonly defaultSide?: 'top' | 'right' | 'bottom' | 'left'
  /** Painted until the first placement when the caller sets no `strategy`; the connection resolves its own. */
  readonly defaultStrategy?: PositionStrategy
  /** Retained closed content may project as an inline region (Drawer only). */
  readonly inlinePresentation?: CreateInlinePresentation
  /** The `sheet` prop presents the open overlay as a sheet. */
  readonly sheet?: CreateSheet
  /**
   * Follows the pointer and the focus of the trigger, also while no content is mounted. A Tooltip always has it, and a
   * Popover has it with `hover`.
   */
  readonly createTrigger?: (props: OverlayRootProps, options: PopupTriggerOptions) => PopupTriggerConnection | undefined
  /** A List inside the Content carries the popup's role, and the trigger names that. */
  readonly list?: boolean
  /** Replaces the `disabled` prop where a surrounding form field also decides it. The family reconnects when it changes. */
  readonly disabled?: () => boolean
  /** Undefined while a part the family needs is not mounted. */
  create(options: PopupFactoryOptions): PopupConnection | undefined
}

export interface PopupComponentConfig extends OverlayRootConfig {
  readonly role: 'dialog' | 'alertdialog' | 'tooltip'
  readonly modal: boolean
  readonly describeTrigger?: (describedBy: string | undefined, contentID: string, present: boolean) => string | undefined
  readonly closeOnEscape?: boolean
  readonly closeOnInteractOutside?: boolean
}

/** The resolved Root props the behavior reads. A family leaves out what it does not offer; only set ones reach its connection. */
export type OverlayRootProps = { readonly [Key in keyof ResolvedPositionProps]?: ResolvedPositionProps[Key] | undefined } & {
  readonly whenAnchorHidden?: AnchorHiddenPolicy | undefined
  readonly openDelay?: number | undefined
  readonly closeDelay?: number | undefined
  readonly group?: TooltipGroup | undefined
  readonly open?: boolean | undefined
  readonly defaultOpen: boolean
  readonly disabled: boolean
  readonly modal?: boolean | undefined
  readonly label?: string | undefined
  readonly describedBy?: string | undefined
  readonly initialFocus?: HTMLElement | undefined
  readonly restoreFocusTarget?: AnchorElement | null | undefined
  readonly anchor?: AnchorElement | null | undefined
  readonly autoFocus?: boolean | undefined
  readonly restoreFocus?: boolean | undefined
  readonly trapFocus?: boolean | undefined
  readonly closeOnEscape: boolean
  readonly closeOnInteractOutside: boolean
  readonly closeOnFocusLeave: boolean
  readonly interactOutsideExclusions?: readonly HTMLElement[] | undefined
  readonly swipeToDismiss?: boolean | undefined
  readonly swipeThreshold?: number | undefined
  readonly swipeVelocityThreshold?: number | undefined
  readonly arrowPadding?: number | undefined
  readonly unmountOnExit?: boolean | undefined
  readonly inline?: boolean | undefined
  readonly sheet?: boolean | undefined
  readonly hover?: PopoverHover | undefined
}

/** Leaves out unset values, so that the connection's own defaults apply. */
function defined<Values extends object>(values: Values): { readonly [Key in keyof Values]?: Exclude<Values[Key], undefined> } {
  return Object.fromEntries(Object.entries(values).filter(([, value]) => value !== undefined)) as { [Key in keyof Values]?: Exclude<Values[Key], undefined> }
}

export interface OverlayRootEmit {
  (event: 'openChangeRequest', details: PopupOpenChangeRequestDetails): void
  (event: 'update:open', open: boolean): void
  (event: 'afterClose'): void
  (event: 'anchorPositioned', anchor: AnchorElement): void
}

export interface OverlayElements {
  readonly trigger: AnchorElement
  readonly anchor: AnchorElement
  readonly arrow: HTMLElement
  readonly overlay: HTMLElement
  readonly handle: HTMLElement
  readonly content: HTMLElement
  readonly list: HTMLElement
}

export type OverlayElementPart = keyof OverlayElements

export interface OverlayContext {
  readonly scope: string
  readonly active: Readonly<ShallowRef<boolean>>
  readonly open: ComputedRef<boolean>
  /** What the surfaces present: the open state, until an ancestor that closes takes them with it. */
  readonly shown: ComputedRef<boolean>
  /** Counted by the overlays opened from this one while they play their exit. */
  readonly exits: ShallowRef<number>
  readonly inline: Readonly<ShallowRef<boolean>>
  /** Whether the overlay is presented as a sheet now. */
  readonly sheet: Readonly<Ref<boolean>>
  readonly presentation: Readonly<ShallowRef<DOMLayerPresentationSnapshot | undefined>>
  readonly replacing: Readonly<ShallowRef<boolean>>
  readonly inputMethod: Readonly<ShallowRef<PopupInputMethod>>
  readonly disabled: ComputedRef<boolean>
  /** Whether the overlay is modal in its current placement. */
  readonly modal: ComputedRef<boolean>
  readonly unmountOnExit: ComputedRef<boolean>
  readonly label: ComputedRef<string | undefined>
  /** The references below are set only while the element they name is mounted, and never during SSR or hydration. */
  readonly labelledBy: ComputedRef<string | undefined>
  readonly describedBy: ComputedRef<string | undefined>
  readonly controls: ComputedRef<string | undefined>
  /** The value every surface and backdrop of the family carries as `data-placement`. */
  readonly placement: ComputedRef<'free' | 'edge' | 'anchored' | undefined>
  readonly contentID: string
  readonly listID: string
  readonly titleID: string
  readonly descriptionID: string
  /** Set where the family always sits at an edge. */
  readonly side: ComputedRef<'top' | 'right' | 'bottom' | 'left' | undefined>
  /** Whether the overlay is placed against an element now and the caller left that on. */
  readonly position: ComputedRef<boolean>
  readonly strategy: ComputedRef<PositionStrategy>
  registerPresence(part: 'content' | 'overlay', present: ShallowRef<boolean>): () => void
  /** A mounted Title or Description; the returned disposer releases it. */
  registerLabel(part: 'title' | 'description'): () => void
  registerElement<Part extends OverlayElementPart>(part: Part, element?: OverlayElements[Part]): void
  /** A mounted Handle of a sheet; the returned disposer releases it. */
  registerSwipe(swipe: SwipeToDismiss): () => void
  activateTrigger(event?: Event): void
  deactivateTrigger(event?: Event): void
  close(event?: MouseEvent): void
  refresh(): void
}

export interface OverlayRoot {
  readonly context: OverlayContext
  requestClose(reason?: LayerCloseReason): void
  /**
   * Proposes to open while no connection exists, as for content that mounts only when it opens. False when there is a
   * connection to ask instead, and when the root is disabled, unavailable or already open, or the request was refused.
   */
  proposeOpen(cause: PopupEventCause): boolean
  /**
   * Makes a new connection for options the family cannot replace in place. It runs after rendering, so a controlled
   * open state that changed with them is accepted first by the connection that proposed it.
   */
  reconnect(): void
  /**
   * Drops the connection and gives an uncontrolled root this open state without asking or reporting, as a form reset
   * does; a controlled root keeps its own. A new connection follows.
   */
  resetOpen(open: boolean): void
  /** What `create` receives, for a family whose control asks and opens while no content is mounted. */
  readonly openChange: { readonly request: PopupOpenChangeRequestHandler; readonly change: PopupOpenChangeHandler }
  /** Reactive values for the default slot; read it while rendering. */
  slotProps(): Record<string, unknown>
}

export function useOverlayRoot(config: OverlayRootConfig, props: OverlayRootProps, emit: OverlayRootEmit): OverlayRoot {
  const controlled = useControlledStateInvariant(`${config.scope}Root`, 'open', () => props.open)
  const localOpen = ref(controlled ? props.open as boolean : props.defaultOpen)
  const trigger = shallowRef<AnchorElement>()
  const anchor = shallowRef<AnchorElement>()
  const arrow = shallowRef<HTMLElement>()
  const overlay = shallowRef<HTMLElement>()
  const handle = shallowRef<HTMLElement>()
  const content = shallowRef<HTMLElement>()
  const list = shallowRef<HTMLElement>()
  const connection = shallowRef<PopupConnection>()
  const readAnchoredOptions = (): AnchoredPositionOptions & { readonly position?: boolean } => {
    const options = readPositionOptions(props)
    return props.whenAnchorHidden === undefined ? options : { ...options, whenAnchorHidden: props.whenAnchorHidden }
  }
  providePortalMove(() => connection.value)
  const hostAvailability = useHostActive()
  const parentLayer = useHostLayerParent()
  const parentAllowsPresentation = (): boolean => parentLayer?.available.value ?? true
  const availability = computed(() => hostAvailability.value && (!localOpen.value || parentAllowsPresentation()))
  const active = shallowRef(availability.value)
  provideHostActive(active)
  /** The surface plays its exit because an ancestor closed, while the model may still say open. */
  const leaving = shallowRef(false)
  const shown = computed(() => localOpen.value && !leaving.value)
  /** Overlays opened from this one that still play their exit. */
  const exits = shallowRef(0)
  const invocation = config.scope === 'dialog' || config.scope === 'drawer' || config.scope === 'alert-dialog' ? useHostPopup() : undefined
  const presentation = shallowRef<DOMLayerPresentationSnapshot>()
  const restoreFocusTarget = (): AnchorElement | undefined => props.restoreFocusTarget === undefined
    ? invocation?.restoreFocusTarget : props.restoreFocusTarget ?? undefined
  const region = config.inlinePresentation?.({
    props, controlled, open: localOpen, active, trigger, content, presentation, restoreFocusTarget,
    destroyed: () => destroyed, disconnect: () => { disconnect() }, scheduleConnect: () => { scheduleConnect() },
  })
  const inline = region?.inline ?? shallowRef(false)
  let reservation = invocation?.reservation
  if (reservation !== undefined && (!localOpen.value || inline.value)) throw new TypeError('A reserved popup binding requires an initially open overlay.')
  invocation?.attach(() => { requestClose() })
  // The host binding hears a request before the application, so either can refuse it.
  const announceRequest: PopupOpenChangeRequestHandler = (details) => {
    invocation?.onOpenChangeRequest(details)
    emit('openChangeRequest', details)
  }
  const publishOpen: PopupOpenChangeHandler = (next, { inputMethod: method }) => {
    inputMethod.value = method
    if (!controlled) localOpen.value = next
    try { if (!controlled) invocation?.onOpenChange(next) }
    finally { emit('update:open', next) }
  }
  // A connection asks for itself; without one the root asks and proposes the state.
  const proposeOpen = (next: boolean, cause: PopupEventCause): boolean => {
    if (next === localOpen.value) return false
    if (!disabled.value && (!requestOpenChange(announceRequest, next, cause) || next === localOpen.value)) return false
    inputMethod.value = cause.inputMethod ?? 'programmatic'
    if (!controlled) {
      localOpen.value = next
      invocation?.onOpenChange(next)
    }
    emit('update:open', next)
    return true
  }
  const requestClose = (cause: PopupEventCause = {}): void => {
    if (connection.value) connection.value.handleEvent('close', cause)
    else proposeOpen(false, cause)
  }
  const inputMethod = shallowRef<PopupInputMethod>('programmatic')
  const layerHost = useHostLayer()
  const contentPresence = shallowRef<ShallowRef<boolean>>()
  const overlayPresence = shallowRef<ShallowRef<boolean>>()
  const sheet = config.sheet?.({
    props, anchored: config.positioned === true, open: localOpen, connection,
    present: () => contentPresence.value?.value === true || overlayPresence.value?.value === true,
  })
  const presentedSheet = sheet?.presented ?? shallowRef(false)
  let stopPresentation: (() => void) | undefined
  const id = useHostID()
  const contentID = `sectile-${config.scope}-${id}-content`
  const listID = `sectile-${config.scope}-${id}-list`
  const titleID = `sectile-${config.scope}-${id}-title`
  const descriptionID = `sectile-${config.scope}-${id}-description`
  const labelParts = { title: shallowRef(0), description: shallowRef(0) }
  const registerLabel = (part: 'title' | 'description'): (() => void) => {
    labelParts[part].value += 1
    return () => { labelParts[part].value -= 1 }
  }
  // Every child has mounted or hydrated by now, so references added from here on cannot cause a mismatch.
  const mounted = shallowRef(false)
  onMounted(() => { mounted.value = true })
  const controls = computed(() => !mounted.value || (config.list ? list : content).value === undefined ? undefined
    : config.list ? listID : contentID)
  const labelledBy = computed(() => props.label === undefined && labelParts.title.value > 0 ? titleID : undefined)
  const describedBy = computed(() => props.describedBy ?? (labelParts.description.value > 0 ? descriptionID : undefined))
  const placementName = computed(() => inline.value ? undefined
    : config.directional === true || presentedSheet.value ? 'edge' : config.positioned === true ? 'anchored' : 'free')
  const open = computed(() => localOpen.value)
  const disabled = computed(config.disabled ?? (() => props.disabled))
  const modal = computed(() => presentedSheet.value || props.modal === true)
  const unmountOnExit = computed(() => props.unmountOnExit === true)
  const label = computed(() => props.label)
  const side = computed(() => config.directional === true ? props.side ?? config.defaultSide ?? 'bottom' : undefined)
  const position = computed(() => config.positioned === true && props.position !== false && !presentedSheet.value)
  const strategy = computed(() => props.strategy ?? config.defaultStrategy ?? 'absolute')
  const update = (): void => {
    const current = connection.value
    if (current && !current.getActive()) {
      if (localOpen.value && presentation.value?.phase === 'exiting') leaving.value = true
      if (!leaving.value) active.value = false
      invocation?.onActiveChange?.(false)
      return
    }
    if (current === undefined || current.getLayerOrder() === null || presentation.value?.phase === 'active') return
    stopPresentation?.()
    const subscribed = current.subscribeLayerPresentation((snapshot) => { presentation.value = snapshot })
    if (!subscribed.ok) throw new SectileResultError(subscribed.error)
    stopPresentation = subscribed.value
  }
  const disconnect = (): void => {
    stopPresentation?.()
    stopPresentation = undefined
    try { connection.value?.disconnect() }
    finally { connection.value = undefined; presentation.value = undefined }
  }
  const registerPresence = (part: 'content' | 'overlay', present: ShallowRef<boolean>): (() => void) => {
    const target = part === 'content' ? contentPresence : overlayPresence
    target.value = present
    return () => { if (target.value === present) target.value = undefined }
  }
  let inactiveClosePending = false
  const afterClose = (): void => {
    inactiveClosePending = false
    try { invocation?.onAfterClose() }
    finally { emit('afterClose') }
  }
  /** Ends the exit of the layer; true when it ended now. */
  const completeExit = (): boolean => {
    const snapshot = presentation.value
    if (snapshot?.phase !== 'exiting') return false
    const result = connection.value?.completeLayerExit(snapshot.generation)
    if (result !== undefined && !result.ok) throw new SectileResultError(result.error)
    return result?.ok === true && presentation.value?.phase === 'closed' && presentation.value.generation === snapshot.generation
  }
  const parentExits = parentLayer?.exits
  if (parentExits) watch(() => active.value && presentation.value?.phase === 'exiting', (next) => { parentExits.value += next ? 1 : -1 }, { flush: 'sync' })
  watch([active, shown, presentation, () => contentPresence.value?.value, () => overlayPresence.value?.value, exits], ([available, visible, snapshot, panel, backdrop, descendants]) => {
    if (!available || visible || panel === true || backdrop === true || descendants > 0) return
    // An open model has not closed; its surface only left with the ancestor.
    if (localOpen.value) { completeExit(); leaving.value = false; return }
    if (inactiveClosePending && snapshot?.phase !== 'exiting') { afterClose(); return }
    if (completeExit()) afterClose()
  }, { flush: 'post' })
  let restoreAutoFocusOnClose = false
  let reconnectPending = false
  /** Elements or options changed while inactive, so resuming needs a new connection. */
  let optionsChangedInactive = false
  const replacing = shallowRef(false)
  /** Focus was in the popup when its options changed, and rendering them may remove the item that had it. */
  let heldFocus = false
  const connect = (preserveOpenLifecycle = false): void => {
    if (!availability.value) return
    if (connection.value !== undefined && localOpen.value) replacing.value = true
    try { replaceConnection(() => { renew(preserveOpenLifecycle) }) }
    finally { replacing.value = false }
    if (heldFocus && content.value !== undefined && isFocusDropped(content.value)) connection.value?.focusCurrent?.()
  }
  const renew = (preserveOpenLifecycle: boolean): void => {
    if (inline.value) { disconnect(); return }
    // Exit paint belongs to the current adapter until both Presence owners release it.
    if (presentation.value?.phase === 'exiting' && !localOpen.value) { reconnectPending = true; return }
    reconnectPending = false
    // Content may also have gone while the root was inactive.
    if (content.value === undefined) { disconnect(); return }
    const host = layerHost.value
    if (host === null) unwrap(failResult('construction', 'dom.layer-host-unavailable', 'Managed popup layer host is unavailable'))
    const preserveFocusLifecycle = preserveOpenLifecycle && connection.value !== undefined && localOpen.value
    const completed = presentation.value?.phase === 'closed' ? presentation.value : undefined
    disconnect()
    const positionAnchor = config.positioned === true ? props.anchor ?? anchor.value : anchor.value
    const focusTarget = restoreFocusTarget()
    connection.value = config.create({
      root: content.value,
      ...(controlled ? { open: props.open as boolean } : { defaultOpen: localOpen.value }),
      ...defined({
        trigger: trigger.value,
        anchor: positionAnchor,
        arrow: arrow.value,
        overlay: overlay.value,
        handle: handle.value,
        list: list.value,
        disabled: disabled.value,
        modal: props.modal,
        label: props.label,
        labelledBy: labelledBy.value,
        describedBy: describedBy.value,
        initialFocus: props.initialFocus,
        autoFocus: preserveFocusLifecycle ? false : props.autoFocus,
        restoreFocus: props.restoreFocus,
        restoreFocusTarget: focusTarget,
        trapFocus: props.trapFocus,
        closeOnEscape: props.closeOnEscape,
        closeOnInteractOutside: props.closeOnInteractOutside,
        closeOnFocusLeave: props.closeOnFocusLeave,
        interactOutsideExclusions: props.interactOutsideExclusions,
        side: props.side,
        swipeToDismiss: props.swipeToDismiss,
        swipeThreshold: props.swipeThreshold,
        swipeVelocityThreshold: props.swipeVelocityThreshold,
        arrowPadding: props.arrowPadding,
        layerHost: host ?? undefined,
        reservation,
      }),
      ...(config.positioned === true ? {
        ...readAnchoredOptions(),
        onAnchorPositioned: (anchor: AnchorElement) => { emit('anchorPositioned', anchor) },
      } : {}),
      manageVisibility: false,
      ...(config.triggerMode === 'focus-hover' ? defined({ openDelay: props.openDelay, closeDelay: props.closeDelay, group: props.group }) : {}),
      ...(config.createTrigger ? defined({ hover: props.hover, triggerConnection }) : {}),
      retainExit: true,
      onOpenChangeRequest: announceRequest,
      onOpenChange: publishOpen,
      onUpdate: update,
    })
    if (connection.value === undefined) return
    reservation = undefined
    restoreAutoFocusOnClose = preserveFocusLifecycle && props.autoFocus === true
    sheet?.sync()
    update()
    if (completed && !localOpen.value && presentation.value === undefined) presentation.value = completed
    invocation?.onActiveChange?.(active.value && connection.value.getActive())
    invocation?.onOpenChange(localOpen.value)
  }
  const connectScheduled = shallowRef(false)
  let destroyed = false
  let triggerConnection: PopupTriggerConnection | undefined
  const followTrigger = (): void => {
    if (availability.value && !destroyed) triggerConnection?.connect()
    else triggerConnection?.disconnect()
  }
  /** Follows the current trigger with the current timing. It answers here until the connection that joins it does. */
  const replaceTrigger = (): void => {
    triggerConnection?.disconnect()
    const element = trigger.value
    triggerConnection = element === undefined ? undefined : config.createTrigger?.(props, {
      trigger: element,
      readOpen: () => localOpen.value,
      request: (next, inputMethod, event) => connection.value === undefined && active.value && !(next && disabled.value)
        && proposeOpen(next, { inputMethod, reason: 'trigger', event, trigger: element }),
    })
    followTrigger()
  }
  watch(connectScheduled, async (scheduled) => {
    if (!scheduled) return
    await nextTick()
    connectScheduled.value = false
    if (!destroyed && availability.value) connect()
  }, { flush: 'post' })
  const scheduleConnect = (): void => {
    if (!availability.value || inline.value || connectScheduled.value || destroyed || (props.unmountOnExit && !localOpen.value)) return
    connectScheduled.value = true
  }
  const reconnect = (): void => {
    if (!availability.value) { optionsChangedInactive = true; return }
    // An open popup without items keeps nothing to focus until it has some again.
    heldFocus = connection.value?.holdsFocus?.() === true
      || (heldFocus && content.value !== undefined && isFocusDropped(content.value))
    scheduleConnect()
  }
  const elements: { readonly [Part in OverlayElementPart]: ShallowRef<OverlayElements[Part] | undefined> } = {
    trigger, anchor, arrow, overlay, handle, content, list,
  }
  const syncPosition = (): boolean => {
    const current = connection.value
    if (config.positioned !== true || !current?.syncPosition) return false
    current.syncPosition({
      anchor: props.anchor ?? anchor.value ?? null,
      ...readAnchoredOptions(), ...defined({ arrowPadding: props.arrowPadding }),
    })
    // A sheet that had no anchor to return to may have one now.
    sheet?.sync()
    return true
  }
  // An anchor that unmounted stays connected so the open popup can answer for its removal.
  let droppedAnchor = false
  watch(localOpen, (open) => {
    if (!open) heldFocus = false
    if (open || !droppedAnchor) return
    droppedAnchor = false
    scheduleConnect()
  }, { flush: 'post' })
  const registerElement = <Part extends OverlayElementPart>(part: Part, element?: OverlayElements[Part]): void => {
    if (sheet?.register(part, element)) return
    const target: ShallowRef<OverlayElements[Part] | undefined> = elements[part]
    if (target.value === element) return
    target.value = element
    if (part === 'trigger') replaceTrigger()
    if (part === 'anchor' && props.anchor != null) return
    if (!availability.value) { optionsChangedInactive = true; return }
    if (element === undefined && (part === 'anchor' || part === 'trigger') && config.positioned === true && localOpen.value
      && connection.value !== undefined && (props.anchor ?? anchor.value ?? trigger.value) === undefined) {
      droppedAnchor = true
      connection.value.refresh()
      return
    }
    if (element !== undefined) droppedAnchor = false
    if (part === 'anchor' && syncPosition()) return
    if (presentation.value?.phase === 'exiting' && !localOpen.value) { reconnectPending = true; return }
    if (content.value === undefined) disconnect()
    else scheduleConnect()
  }
  const suspend = (): void => {
    if (destroyed) return
    // A popup that its page put away gives up its focus; one suspended for its parent's new connection keeps it.
    if (!availability.value) heldFocus = false
    region?.forget()
    const current = connection.value
    const exiting = !localOpen.value && presentation.value?.phase === 'exiting'
    if (leaving.value) { completeExit(); leaving.value = false }
    try { current?.suspend() }
    finally {
      followTrigger()
      // A publication error may follow successful native retirement.
      // Unsupported branches leave their actual availability unchanged.
      if (!current || !current.getActive()) {
        inactiveClosePending ||= exiting
        active.value = false
        invocation?.onActiveChange?.(false)
      }
    }
  }
  watch(hostAvailability, (next) => { if (!next) suspend() }, { flush: 'sync' })
  const resume = (): void => {
    leaving.value = false
    followTrigger()
    if (optionsChangedInactive) { optionsChangedInactive = false; connect(true) }
    else if (connection.value) { connection.value.resume(); update() }
    else scheduleConnect()
    active.value = true
    invocation?.onActiveChange?.(connection.value?.getActive() === true)
  }
  watch([availability, leaving], ([next, left], [previous]) => {
    if (destroyed) return
    // Ancestor eligibility changes after native publication has drained.
    if (next) {
      // The connection retired with the ancestor, also when its model closed in the same render.
      if (!previous || left) resume()
    } else if (!left) suspend()
  }, { flush: 'post' })
  if (parentLayer?.replacing) watch(parentLayer.replacing, (next) => {
    if (destroyed || !localOpen.value || connection.value === undefined) return
    if (next) suspend()
    else if (availability.value && !active.value) resume()
  }, { flush: 'sync' })
  watch(presentation, (snapshot) => {
    if (!reconnectPending) return
    if (snapshot?.phase === 'active' && localOpen.value) { connect(true); return }
    if (snapshot?.phase !== 'closed') return
    if (content.value === undefined) {
      reconnectPending = false; disconnect()
      // Keep the completed slot result observable after releasing its native owner.
      presentation.value = snapshot
    }
    else scheduleConnect()
  }, { flush: 'post' })
  watch(layerHost, (host) => {
    // Unavailable boundaries keep the last accepted generation; they never fall back to a parent.
    if (host === null) return
    if (connection.value === undefined) { scheduleConnect(); return }
    unwrap(connection.value.syncLayerHost(host))
  }, { flush: 'post' })
  if (parentLayer) watch([
    connection, () => presentation.value?.generation, () => presentation.value?.phase,
    parentLayer.element, () => parentLayer.presentation.value?.generation, () => parentLayer.presentation.value?.phase,
  ], () => {
    const parent = parentLayer.element.value
    if (parent && presentation.value?.phase === 'active' && parentLayer.presentation.value?.phase === 'active') {
      unwrap(connection.value!.syncLayerParent(parent))
    }
  }, { flush: 'post' })
  const activateTrigger = (event?: Event): void => {
    if (inline.value || connection.value !== undefined || disabled.value) return
    if (event !== undefined && readPopupOpenIntent(event) === null) return
    proposeOpen(true, overlayTriggerCause(event))
  }
  const deactivateTrigger = (event?: Event): void => {
    if (event?.defaultPrevented === true || connection.value !== undefined) return
    proposeOpen(false, { ...overlayTriggerCause(event), reason: 'trigger' })
  }
  watch([
    () => props.open, () => props.modal, () => props.label, () => props.initialFocus, () => props.autoFocus, () => describedBy.value,
    () => labelledBy.value,
    () => props.restoreFocus, () => props.trapFocus, () => props.interactOutsideExclusions, disabled, () => props.restoreFocusTarget,
    () => props.sheet,
  ], (_values, previousValues) => {
    // A simultaneous return to overlay precedes acceptance of its opening.
    region?.yield()
    const current = connection.value
    // Apply the current render's behavior before accepting its open/close transition.
    if (current?.syncBehavior && config.triggerMode !== 'focus-hover') unwrap(current.syncBehavior({
      modal: props.modal === true, autoFocus: props.autoFocus !== false, restoreFocus: props.restoreFocus !== false, trapFocus: props.trapFocus,
      label: props.label, labelledBy: labelledBy.value, describedBy: describedBy.value,
      initialFocus: props.initialFocus, interactOutsideExclusions: props.interactOutsideExclusions,
      restoreFocusTarget: restoreFocusTarget() ?? null,
    }))
    const next = props.open
    const changes = controlled && next !== undefined && !Object.is(next, previousValues[0])
    // An overlay that closes in this render leaves in the placement it has.
    if (!changes || next) sheet?.sync()
    if (!changes) return
    if (next && !parentAllowsPresentation()) suspend()
    if (current === undefined) {
      localOpen.value = next
      invocation?.onOpenChange(next)
      return
    }
    const result = current.syncControlledValue(next)
    if (!result.ok) throw new TypeError(`${config.scope} controlled open state could not be synchronized.`)
    localOpen.value = next
    invocation?.onOpenChange(next)
    if (!next) sheet?.sync()
  })
  watch([
    () => props.swipeToDismiss, () => props.swipeThreshold, () => props.swipeVelocityThreshold,
    () => config.directional === true ? props.side : undefined,
  ], () => {
    const current = connection.value
    if (current?.syncGesture) unwrap(current.syncGesture({ side: side.value ?? 'bottom', swipeToDismiss: props.swipeToDismiss !== false,
      ...defined({ swipeThreshold: props.swipeThreshold, swipeVelocityThreshold: props.swipeVelocityThreshold }) }))
  })
  watch([
    () => props.anchor,
    ...positionSources(props), () => props.arrowPadding, () => props.whenAnchorHidden,
  ], syncPosition, { flush: 'post' })
  // After rendering, so that the trigger already shows its own state or that of the root.
  watch(disabled, (next) => {
    const current = connection.value
    if (current?.syncDisabled) unwrap(current.syncDisabled(next))
  }, { flush: 'post' })
  watch([() => props.closeOnEscape, () => props.closeOnInteractOutside, () => props.closeOnFocusLeave], () => {
    const current = connection.value
    if (current) unwrap(current.syncDismissal({ closeOnEscape: props.closeOnEscape, closeOnInteractOutside: props.closeOnInteractOutside, closeOnFocusLeave: props.closeOnFocusLeave }))
  })
  if (config.createTrigger) watch([() => props.openDelay, () => props.closeDelay, () => props.group, () => props.hover], () => {
    replaceTrigger()
    scheduleConnect()
  })
  watch(localOpen, (next, previous) => {
    if (connection.value === undefined) triggerConnection?.sync()
    region?.follow(next, previous)
    if (next) inactiveClosePending = false
    if (!next && !active.value) inactiveClosePending = true
    if (!next && restoreAutoFocusOnClose) scheduleConnect()
  })
  region?.start()
  onBeforeUnmount(() => {
    destroyed = true
    region?.forget()
    try { disconnect() }
    finally { followTrigger(); invocation?.detach() }
  })
  return {
    context: {
      scope: config.scope, active, open, shown, exits, inline, presentation, replacing, inputMethod, disabled, modal, unmountOnExit, label, labelledBy, describedBy, controls, contentID, listID, titleID, descriptionID, side, position, strategy,
      sheet: presentedSheet, placement: placementName, registerPresence, registerLabel, registerElement, activateTrigger, deactivateTrigger,
      registerSwipe: (swipe) => sheet?.registerSwipe(swipe) ?? (() => {}),
      close: (event) => { requestClose({ inputMethod: popupInputMethod(event), reason: 'close-button', event }) },
      refresh: () => { connection.value?.refresh() },
    },
    requestClose: (reason) => { requestClose({ reason }) },
    proposeOpen: (cause) => !destroyed && connection.value === undefined && !disabled.value && active.value && proposeOpen(true, cause),
    reconnect,
    openChange: { request: announceRequest, change: publishOpen },
    resetOpen: (next) => {
      if (destroyed) return
      // The content still plays its exit, and its end still counts as closed.
      if (presentation.value?.phase === 'exiting' && !(controlled ? localOpen.value : next)) inactiveClosePending = true
      if (localOpen.value && (controlled || next)) replacing.value = true
      disconnect()
      if (!controlled) localOpen.value = next
      reconnect()
    },
    slotProps: () => ({
      open: open.value, disabled: disabled.value, inputMethod: inputMethod.value, presentation: presentation.value,
      ...(region === undefined ? {} : { inline: inline.value }), ...(sheet === undefined ? {} : { sheet: presentedSheet.value }),
    }),
  }
}

export interface OverlayContent {
  readonly element: Readonly<ShallowRef<HTMLElement | undefined>>
  /** False once a closed surface that unmounts has left, and everything opened from it as well. */
  readonly mounted: ComputedRef<boolean>
  /** Registers the rendered element with its root. */
  readonly elementRef: (candidate: unknown) => void
  /** What every family writes on its surface; read it while rendering. The family adds its role, name and own state. */
  attributes(): Record<string, unknown>
}

/** Presence, layer parenthood and native registration of an overlay's Content part. */
export function useOverlayContent(root: OverlayContext): OverlayContent {
  const element = shallowRef<HTMLElement>()
  const retainedReopen = shallowRef(0)
  const direction = useHostDirection()
  provideHostLayerParent({ element, presentation: root.presentation, replacing: root.replacing, exits: root.exits, open: root.open, inline: root.inline, active: root.active })
  const visible = computed(() => root.shown.value || root.inline.value)
  const present = usePresence(visible, element, () => { retainedReopen.value += 1 }, root.active)
  onBeforeUnmount(root.registerPresence('content', present))
  const refreshAfterRender = async (): Promise<void> => { await nextTick(); root.refresh() }
  // A resumed connection measures while the surface is still rendered hidden, so it measures again afterwards.
  watch([present, retainedReopen, root.active], refreshAfterRender, { flush: 'post' })
  return {
    element, mounted: computed(() => !root.unmountOnExit.value || present.value || root.exits.value > 0),
    elementRef: (candidate) => {
      const node = candidate instanceof HTMLElement ? candidate : undefined
      element.value = node
      root.registerElement('content', node)
    },
    attributes: () => {
      const retiring = !root.active.value || (!visible.value && present.value)
      return {
        id: root.contentID, hidden: !root.active.value || !present.value, dir: direction.value,
        ...(retiring ? { inert: true, 'aria-hidden': 'true' } : {}),
        'data-placement': root.placement.value,
        style: root.position.value
          ? { position: root.strategy.value, ...(element.value === undefined ? { visibility: 'hidden' } : {}) }
          : undefined,
        'data-scope': root.scope, 'data-part': 'content', 'data-state': root.shown.value ? 'open' : 'closed',
        'data-input-method': root.inputMethod.value,
      }
    },
  }
}

/**
 * The attributes of an overlay trigger. A description-only trigger (tooltip) passes no popup; `controls` is the
 * id of the mounted surface or inner list.
 */
export function overlayTriggerAttributes(
  open: boolean,
  popup?: { readonly haspopup: 'dialog' | 'listbox' | 'menu' | 'tree' | 'grid' | undefined; readonly controls: string | undefined },
): Record<string, string | undefined> {
  return {
    ...(popup === undefined ? {} : {
      'aria-haspopup': popup.haspopup, 'aria-expanded': String(open),
      // What the caller wrote stays in effect while nothing is mounted to name.
      ...(popup.controls === undefined ? {} : { 'aria-controls': popup.controls }),
    }),
    'data-state': open ? 'open' : 'closed',
  }
}

/** How an event on a trigger asks its overlay to open or close. */
export function overlayTriggerCause(event?: Event): PopupEventCause {
  const trigger = anchorElementOf(event?.currentTarget)
  return { inputMethod: popupInputMethod(event), event, ...(trigger === undefined ? {} : { trigger }) }
}

function popupInputMethod(event?: Event): PopupInputMethod {
  if (event === undefined) return 'programmatic'
  return event.type === 'pointerenter' || event.type === 'pointerleave'
    || event.type === 'click' && (event as MouseEvent).detail !== 0 ? 'pointer' : 'keyboard'
}
