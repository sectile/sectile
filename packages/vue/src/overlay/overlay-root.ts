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
  type ShallowRef,
} from 'vue'
import type { TooltipGroup } from '@sectile/dom/tooltip'
import type { PopoverHover } from '@sectile/dom/popover'
import { positionSources, readPositionOptions, type ResolvedPositionProps } from '../internal/position-options.js'
import type { PopupAnchorPositionedHandler, PositionStrategy } from '@sectile/dom/position'
import type { AnchoredPositionOptions, AnchorHiddenPolicy } from '@sectile/dom/popover'
import { requestOpenChange } from '@sectile/dom/dialog'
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
import { providePortalMove } from '../internal/portal-move.js'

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
  syncControlledValue(open: boolean): { readonly ok: boolean }
  handleEvent(event: 'open' | 'close' | 'toggle', cause?: PopupEventCause): boolean
  refresh(): void
  prepareMove(): void
  completeMove(restoreFocus?: boolean): void
  disconnect(): void
}

export interface PopupFactoryOptions extends AnchoredPositionOptions {
  readonly openDelay?: number
  readonly closeDelay?: number
  readonly group?: TooltipGroup
  readonly hover?: PopoverHover
  readonly root: HTMLElement
  readonly trigger?: HTMLElement
  readonly anchor?: HTMLElement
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
  readonly initialFocus?: HTMLElement
  readonly autoFocus?: boolean
  readonly restoreFocus?: boolean
  readonly restoreFocusTarget?: HTMLElement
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
  readonly inlinePresentation?: boolean
  /** A resting pointer may also open the click popup (Popover only). */
  readonly hoverIntent?: boolean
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
  readonly restoreFocusTarget?: HTMLElement | null | undefined
  readonly anchor?: HTMLElement | null | undefined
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
  (event: 'anchorPositioned', anchor: HTMLElement): void
}

export type OverlayElementPart = 'trigger' | 'anchor' | 'arrow' | 'overlay' | 'handle' | 'content' | 'list'

export interface OverlayContext {
  readonly scope: string
  readonly active: Readonly<ShallowRef<boolean>>
  readonly open: ComputedRef<boolean>
  readonly inline: ComputedRef<boolean>
  readonly presentation: Readonly<ShallowRef<DOMLayerPresentationSnapshot | undefined>>
  readonly replacing: Readonly<ShallowRef<boolean>>
  readonly inputMethod: Readonly<ShallowRef<PopupInputMethod>>
  readonly disabled: ComputedRef<boolean>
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
  readonly side: ComputedRef<'top' | 'right' | 'bottom' | 'left'>
  /** Whether the family is placed against an element and the caller left that on. */
  readonly position: ComputedRef<boolean>
  readonly strategy: ComputedRef<PositionStrategy>
  registerPresence(part: 'content' | 'overlay', present: ShallowRef<boolean>): () => void
  /** A mounted Title or Description; the returned disposer releases it. */
  registerLabel(part: 'title' | 'description'): () => void
  registerElement(part: OverlayElementPart, element?: HTMLElement): void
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
  const requestedPlacement = (): 'overlay' | 'inline' => config.inlinePresentation && props.inline ? 'inline' : 'overlay'
  const validatePlacement = (): void => {
    if (requestedPlacement() === 'inline' && (props.open === true || props.defaultOpen === true || props.unmountOnExit)) {
      throw new TypeError('Inline Drawer presentation requires closed, retained content.')
    }
  }
  validatePlacement()
  const placement = shallowRef(requestedPlacement())
  const inline = computed(() => placement.value === 'inline')
  const trigger = shallowRef<HTMLElement>()
  const anchor = shallowRef<HTMLElement>()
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
  const invocation = config.scope === 'dialog' || config.scope === 'drawer' || config.scope === 'alert-dialog' ? useHostPopup() : undefined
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
  const presentation = shallowRef<DOMLayerPresentationSnapshot>()
  const inputMethod = shallowRef<PopupInputMethod>('programmatic')
  const layerHost = useHostLayer()
  const contentPresence = shallowRef<ShallowRef<boolean>>()
  const overlayPresence = shallowRef<ShallowRef<boolean>>()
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
    : config.directional === true ? 'edge' : config.positioned === true ? 'anchored' : 'free')
  const open = computed(() => localOpen.value)
  const disabled = computed(config.disabled ?? (() => props.disabled))
  const modal = computed(() => props.modal === true)
  const unmountOnExit = computed(() => props.unmountOnExit === true)
  const label = computed(() => props.label)
  const side = computed(() => props.side ?? config.defaultSide ?? 'bottom')
  const position = computed(() => config.positioned === true && props.position !== false)
  const strategy = computed(() => props.strategy ?? config.defaultStrategy ?? 'absolute')
  const update = (): void => {
    const current = connection.value
    if (current && !current.getActive()) {
      active.value = false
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
  watch([active, presentation, () => contentPresence.value?.value, () => overlayPresence.value?.value], ([available, snapshot, panel, backdrop]) => {
    if (!available || localOpen.value || panel === true || backdrop === true) return
    if (inactiveClosePending && snapshot?.phase !== 'exiting') { afterClose(); return }
    if (snapshot?.phase !== 'exiting') return
    const result = connection.value?.completeLayerExit(snapshot.generation)
    if (result !== undefined && !result.ok) throw new SectileResultError(result.error)
    if (result?.ok && presentation.value?.phase === 'closed' && presentation.value.generation === snapshot.generation) {
      afterClose()
    }
  }, { flush: 'post' })
  let restoreAutoFocusOnClose = false
  let reconnectPending = false
  /** Elements or options changed while inactive, so resuming needs a new connection. */
  let optionsChangedInactive = false
  const restoreFocusTarget = (): HTMLElement | undefined => props.restoreFocusTarget === undefined
    ? invocation?.restoreFocusTarget : props.restoreFocusTarget ?? undefined
  let inlineReturn: { readonly panel: HTMLElement; readonly target: HTMLElement; armed: boolean } | undefined
  const rememberInlineOrigin = (): void => {
    const panel = content.value, focused = panel?.ownerDocument.activeElement
    inlineReturn = active.value && props.restoreFocus && panel && focused instanceof HTMLElement && panel.contains(focused)
      ? { panel, target: focused, armed: false } : undefined
  }
  watch(inline, async (next) => {
    if (!next) return
    const pending = inlineReturn; inlineReturn = undefined
    if (!pending?.armed) return
    await nextTick()
    if (destroyed || !inline.value || localOpen.value || !active.value || !props.restoreFocus || content.value !== pending.panel) return
    const panel = pending.panel, document = panel.ownerDocument
    const focused = (panel.getRootNode() as Document | ShadowRoot).activeElement
    if (focused && focused !== document.body && focused !== document.documentElement && !panel.contains(focused)) return
    for (const target of [restoreFocusTarget(), trigger.value, pending.target]) {
      if (!target || !panel.contains(target) || !target.isConnected || target.closest('[hidden],[inert],[aria-hidden="true"],:disabled')) continue
      let visible = true
      for (let node: HTMLElement | null = target; node; node = node.parentElement) {
        const style = document.defaultView?.getComputedStyle(node)
        if (style?.display === 'none' || style?.visibility === 'hidden' || style?.visibility === 'collapse' || style?.contentVisibility === 'hidden') { visible = false; break }
      }
      if (!visible) continue
      target.focus({ preventScroll: true })
      break
    }
  }, { flush: 'post' })
  const replacing = shallowRef(false)
  const connect = (preserveOpenLifecycle = false): void => {
    if (!availability.value) return
    if (connection.value !== undefined && localOpen.value) replacing.value = true
    try { replaceConnection(preserveOpenLifecycle) }
    finally { replacing.value = false }
  }
  const replaceConnection = (preserveOpenLifecycle: boolean): void => {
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
        onAnchorPositioned: (anchor: HTMLElement) => { emit('anchorPositioned', anchor) },
      } : {}),
      manageVisibility: false,
      ...(config.triggerMode === 'focus-hover' ? defined({ openDelay: props.openDelay, closeDelay: props.closeDelay, group: props.group }) : {}),
      ...(config.hoverIntent && props.hover !== undefined ? { hover: props.hover } : {}),
      retainExit: true,
      onOpenChangeRequest: announceRequest,
      onOpenChange: publishOpen,
      onUpdate: update,
    })
    if (connection.value === undefined) return
    reservation = undefined
    restoreAutoFocusOnClose = preserveFocusLifecycle && props.autoFocus === true
    update()
    if (completed && !localOpen.value && presentation.value === undefined) presentation.value = completed
    invocation?.onActiveChange?.(active.value && connection.value.getActive())
    invocation?.onOpenChange(localOpen.value)
  }
  const connectScheduled = shallowRef(false)
  let destroyed = false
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
    if (availability.value) scheduleConnect()
    else optionsChangedInactive = true
  }
  const elements = { trigger, anchor, arrow, overlay, handle, content, list }
  const syncPosition = (): boolean => {
    const current = connection.value
    if (config.positioned !== true || !current?.syncPosition) return false
    current.syncPosition({
      anchor: props.anchor ?? anchor.value ?? null,
      ...readAnchoredOptions(), ...defined({ arrowPadding: props.arrowPadding }),
    })
    return true
  }
  // An anchor that unmounted stays connected so the open popup can answer for its removal.
  let droppedAnchor = false
  watch(localOpen, (open) => {
    if (open || !droppedAnchor) return
    droppedAnchor = false
    scheduleConnect()
  }, { flush: 'post' })
  const registerElement = (part: OverlayElementPart, element?: HTMLElement): void => {
    const target = elements[part]
    if (target.value === element) return
    target.value = element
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
    inlineReturn = undefined
    const current = connection.value
    const exiting = presentation.value?.phase === 'exiting'
    try { current?.suspend() }
    finally {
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
    if (optionsChangedInactive) { optionsChangedInactive = false; connect(true) }
    else if (connection.value) { connection.value.resume(); update() }
    else scheduleConnect()
    active.value = true
    invocation?.onActiveChange?.(connection.value?.getActive() === true)
  }
  watch(availability, (next) => {
    if (destroyed) return
    // Ancestor eligibility changes after native publication has drained.
    if (next) resume()
    else suspend()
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
    if (inline.value || event?.defaultPrevented === true || connection.value !== undefined || disabled.value) return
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
  ], (_values, previousValues) => {
    validatePlacement()
    // A simultaneous return to overlay precedes acceptance of its opening.
    if (inline.value && requestedPlacement() === 'overlay') {
      rememberInlineOrigin()
      placement.value = 'overlay'
      scheduleConnect()
    }
    const current = connection.value
    if (current?.syncDisabled) unwrap(current.syncDisabled(disabled.value))
    // Apply the current render's behavior before accepting its open/close transition.
    if (current?.syncBehavior && config.triggerMode !== 'focus-hover') unwrap(current.syncBehavior({
      modal: modal.value, autoFocus: props.autoFocus !== false, restoreFocus: props.restoreFocus !== false, trapFocus: props.trapFocus,
      label: props.label, labelledBy: labelledBy.value, describedBy: describedBy.value,
      initialFocus: props.initialFocus, interactOutsideExclusions: props.interactOutsideExclusions,
      restoreFocusTarget: restoreFocusTarget() ?? null,
    }))
    const next = props.open
    if (!controlled || next === undefined || Object.is(next, previousValues[0])) return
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
  })
  watch([
    () => props.swipeToDismiss, () => props.swipeThreshold, () => props.swipeVelocityThreshold,
    () => config.directional === true ? props.side : undefined,
  ], () => {
    const current = connection.value
    if (current?.syncGesture) unwrap(current.syncGesture({ side: side.value, swipeToDismiss: props.swipeToDismiss !== false,
      ...defined({ swipeThreshold: props.swipeThreshold, swipeVelocityThreshold: props.swipeVelocityThreshold }) }))
  })
  watch([
    () => props.anchor,
    ...positionSources(props), () => props.arrowPadding, () => props.whenAnchorHidden,
  ], syncPosition, { flush: 'post' })
  watch([() => props.closeOnEscape, () => props.closeOnInteractOutside, () => props.closeOnFocusLeave], () => {
    const current = connection.value
    if (current) unwrap(current.syncDismissal({ closeOnEscape: props.closeOnEscape, closeOnInteractOutside: props.closeOnInteractOutside, closeOnFocusLeave: props.closeOnFocusLeave }))
  })
  watch([() => props.openDelay, () => props.closeDelay, () => props.group], () => { if (config.triggerMode === 'focus-hover') scheduleConnect() })
  if (config.hoverIntent) watch(() => props.hover, scheduleConnect)
  watch(localOpen, (next, previous) => {
    if (inlineReturn) {
      if (next) inlineReturn.armed = false
      else if (previous && requestedPlacement() === 'inline') inlineReturn.armed = true
      else inlineReturn = undefined
    }
    if (next) inactiveClosePending = false
    if (!next && !active.value) inactiveClosePending = true
    if (!next && restoreAutoFocusOnClose) scheduleConnect()
  })
  if (config.inlinePresentation) watch([
    requestedPlacement, () => props.unmountOnExit, () => props.open, () => props.defaultOpen,
    localOpen, () => presentation.value?.phase,
  ], () => {
    validatePlacement()
    const requested = requestedPlacement()
    if (requested === placement.value) return
    // Controlled refusal and retained exit paint belong to the incumbent owner.
    if (requested === 'inline' && (localOpen.value || presentation.value?.phase === 'active' || presentation.value?.phase === 'exiting')) return
    if (requested === 'inline') disconnect()
    else if (inline.value) rememberInlineOrigin()
    placement.value = requested
    if (requested === 'overlay') {
      // A rejected inline opening may leave the controlled prop unchanged.
      // The new overlay owner admits that current value, not a stale local copy.
      if (controlled && props.open !== undefined) localOpen.value = props.open
      scheduleConnect()
    }
  })
  onBeforeUnmount(() => {
    destroyed = true
    inlineReturn = undefined
    try { disconnect() }
    finally { invocation?.detach() }
  })
  return {
    context: {
      scope: config.scope, active, open, inline, presentation, replacing, inputMethod, disabled, modal, unmountOnExit, label, labelledBy, describedBy, controls, contentID, listID, titleID, descriptionID, side, position, strategy,
      placement: placementName, registerPresence, registerLabel, registerElement, activateTrigger, deactivateTrigger,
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
      ...(config.inlinePresentation ? { inline: inline.value } : {}),
    }),
  }
}

export interface OverlayContent {
  readonly element: Readonly<ShallowRef<HTMLElement | undefined>>
  readonly present: Readonly<ShallowRef<boolean>>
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
  provideHostLayerParent({ element, presentation: root.presentation, replacing: root.replacing, open: root.open, inline: root.inline, active: root.active })
  const visible = computed(() => root.open.value || root.inline.value)
  const present = usePresence(visible, element, () => { retainedReopen.value += 1 }, root.active)
  onBeforeUnmount(root.registerPresence('content', present))
  const refreshAfterRender = async (): Promise<void> => { await nextTick(); root.refresh() }
  // A resumed connection measures while the surface is still rendered hidden, so it measures again afterwards.
  watch([present, retainedReopen, root.active], refreshAfterRender, { flush: 'post' })
  return {
    element, present,
    elementRef: (candidate) => {
      const node = candidate instanceof HTMLElement ? candidate : undefined
      element.value = node
      root.registerElement('content', node)
    },
    attributes: () => {
      const retiring = !root.active.value || (!root.inline.value && !root.open.value && present.value)
      return {
        id: root.contentID, hidden: !root.active.value || !present.value, dir: direction.value,
        ...(retiring ? { inert: true, 'aria-hidden': 'true' } : {}),
        'data-placement': root.placement.value,
        style: root.position.value
          ? { position: root.strategy.value, ...(element.value === undefined ? { visibility: 'hidden' } : {}) }
          : undefined,
        'data-scope': root.scope, 'data-part': 'content', 'data-state': root.open.value ? 'open' : 'closed',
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
      'aria-haspopup': popup.haspopup, 'aria-expanded': String(open), 'aria-controls': popup.controls,
    }),
    'data-state': open ? 'open' : 'closed',
  }
}

/** How an event on a trigger asks its overlay to open or close. */
export function overlayTriggerCause(event?: Event): PopupEventCause {
  const trigger = event?.currentTarget
  return {
    inputMethod: popupInputMethod(event), event,
    ...(typeof HTMLElement !== 'undefined' && trigger instanceof HTMLElement ? { trigger } : {}),
  }
}

function popupInputMethod(event?: Event): PopupInputMethod {
  if (event === undefined) return 'programmatic'
  return event.type === 'mouseenter' || event.type === 'mouseleave'
    || event.type === 'click' && (event as MouseEvent).detail !== 0 ? 'pointer' : 'keyboard'
}
