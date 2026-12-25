/** What the choice controls that open a list share: one connection for the control and its list, on the overlay root. */
import { nextTick, onBeforeUnmount, watch } from 'vue'
import type { SelectOpenIntent } from '@sectile/dom/select'
import type { LayerCloseReason, PopupEventCause, PopupOpenChangeRequestDetails, PopupOpenChangeRequestHandler } from '@sectile/dom/dialog'
import { okResult, type Result } from '@sectile/core/result'
import { containsFocus } from '../internal/focus.js'
import type { AnchoredPopupRootProps } from '../internal/position-options.js'
import { createSheet } from './sheet.js'
import {
  useOverlayRoot, type OverlayRoot, type OverlayRootEmit, type OverlayRootProps, type PopupConnection, type PopupFactoryOptions,
} from './overlay-root.js'

export interface ChoicePopupRootProps extends AnchoredPopupRootProps {
  /** Mounts the content only while it shows. */
  readonly unmountOnExit?: boolean
}
export interface ChoicePopupRootExpose {
  /**
   * Asks the list to close; `openChangeRequest` reports `reason`, which defaults to `'programmatic'` and then cannot be
   * cancelled.
   */
  requestClose(reason?: LayerCloseReason): void
}
export type ChoicePopupOpenChangeRequestHandler = PopupOpenChangeRequestHandler

export const choicePopupEmits = {
  openChangeRequest: (_details: PopupOpenChangeRequestDetails): boolean => true,
  'update:open': (_open: boolean): boolean => true,
  afterClose: (): boolean => true,
}

interface ChoiceConnection extends Omit<PopupConnection, 'getSnapshot' | 'syncControlledValue' | 'handleEvent' | 'syncPlacement'>,
  Required<Pick<PopupConnection, 'syncPlacement'>> {
  getSnapshot(): { readonly revision: number; readonly state: { readonly open: boolean } }
  handleEvent(event: 'open' | 'close' | 'toggle', cause?: PopupEventCause): boolean
  handleKey(key: string): boolean
  focusCurrent(): void
  takeFocusRequest(): boolean
}

export type ChoicePopupConnectionOptions = Omit<PopupFactoryOptions, 'root' | 'trigger' | 'onAnchorPositioned'> & {
  readonly popup: HTMLElement
  readonly trigger: HTMLButtonElement
}

export interface ChoicePopupFamily<Connection extends ChoiceConnection> {
  readonly scope: string
  /** The options sit in a List part of their own inside the Content. */
  readonly list?: boolean
  readonly disabled: () => boolean
  /** What a trigger event asks for while the content is not mounted. */
  readonly readIntent: (event: Event) => SelectOpenIntent | null
  /**
   * Undefined while a part the family needs is not mounted. `opening` says that the connection comes with a list that
   * opens: it starts without a highlight and is entered. Any other connection takes over the highlight there is.
   */
  connect(options: ChoicePopupConnectionOptions, opening: boolean): Connection | undefined
  syncOpen(connection: Connection, open: boolean): Result<unknown>
  /** Takes over what the connection now holds. */
  publish(connection: Connection): void
}

export interface ChoicePopup<Connection extends ChoiceConnection> {
  readonly overlay: OverlayRoot
  connection(): Connection | undefined
  /** Opens from a trigger event while no connection listens. */
  openFromTrigger(event: Event): void
}

export function useChoicePopup<Connection extends ChoiceConnection>(
  family: ChoicePopupFamily<Connection>, props: OverlayRootProps, emit: OverlayRootEmit,
): ChoicePopup<Connection> {
  let owner: Connection | undefined
  // The key that opened the list before there was a connection; the one its opening creates carries it out.
  let pendingKey: string | undefined
  // The connection that was replaced had still to focus the option it highlighted.
  let pendingFocus = false
  // The connection that was replaced showed the list, and it has stayed open since.
  let shown = false
  const create = (options: PopupFactoryOptions): PopupConnection | undefined => {
    const { root: popup, trigger, onAnchorPositioned: _, ...shared } = options
    if (!(trigger instanceof HTMLButtonElement)) return undefined
    const opening = open.value && !shown
    const connection = family.connect({
      ...shared, popup, trigger,
      // A connection also reports its own release, which says nothing about the root.
      onUpdate: () => { if (owner !== undefined) { family.publish(owner); options.onUpdate() } },
    }, opening)
    if (connection === undefined) return undefined
    const release = (): void => {
      owner = undefined
      pendingFocus = connection.takeFocusRequest()
      shown = open.value && connection.getSnapshot().state.open
      connection.disconnect()
    }
    owner = connection
    const key = pendingKey, focus = pendingFocus || opening
    pendingKey = undefined
    pendingFocus = false
    try {
      family.publish(connection)
      if (key !== undefined && connection.getSnapshot().state.open) connection.handleKey(key)
      else if (focus) connection.focusCurrent()
    } catch (error) {
      // The root never sees a connection that could not be shown.
      release()
      throw error
    }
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
      syncPosition: (position) => { connection.syncPosition?.(position) },
      syncPlacement: (placement, options) => connection.syncPlacement(placement, options),
      syncControlledValue: (open) => {
        const result = family.syncOpen(connection, open)
        return result.ok ? okResult(undefined) : result
      },
      handleEvent: (event, cause) => connection.handleEvent(event, cause),
      refresh: () => { connection.refresh() },
      holdsFocus: () => containsFocus(popup),
      focusCurrent: () => { connection.focusCurrent() },
      prepareMove: () => { connection.prepareMove() },
      completeMove: (restoreFocus) => { connection.completeMove(restoreFocus) },
      disconnect: release,
    }
  }
  const overlay = useOverlayRoot({
    scope: family.scope, triggerMode: 'click', positioned: true, list: family.list === true, disabled: family.disabled, sheet: createSheet, create,
  }, props, emit)
  const { open, active, disabled, deactivateTrigger } = overlay.context
  // A caller may still hold the trigger of a released root.
  let unmounted = false
  onBeforeUnmount(() => { unmounted = true })
  watch(open, (next) => {
    if (next) return
    pendingKey = undefined
    pendingFocus = false
  })
  return {
    overlay,
    connection: () => owner,
    openFromTrigger: (event) => {
      if (unmounted || owner !== undefined || disabled.value || !active.value) return
      const intent = family.readIntent(event)
      if (intent === null) return
      if (event.type !== 'click') event.preventDefault()
      if (open.value) {
        if (event.type === 'click') deactivateTrigger(event)
        else pendingKey = intent.key
        return
      }
      pendingKey = intent.key
      const accepted = overlay.proposeOpen({
        inputMethod: intent.inputMethod, event, ...(event.currentTarget instanceof HTMLElement ? { trigger: event.currentTarget } : {}),
      })
      if (!accepted) { pendingKey = undefined; return }
      // A controlled root that did not follow the proposal has nothing left to carry out.
      void nextTick(() => { if (!open.value) pendingKey = undefined })
    },
  }
}
