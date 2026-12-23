/**
 * What the choice controls with a text input share: a connection that lives as long as the input, and a popup that the
 * overlay root attaches to it only while the content is mounted. Text, listeners and a composition stay with the input.
 */
import { computed, onBeforeUnmount, onMounted, shallowRef, watch, type ShallowRef } from 'vue'
import type { LayerCloseReason, PopupEventCause } from '@sectile/dom/dialog'
import type { ChoicePopupOptions } from '@sectile/dom/combobox'
import { okResult, type Result } from '@sectile/core/result'
import { useNextTickTask } from '../internal/scheduled-task.js'
import {
  useOverlayRoot, type OverlayContext, type OverlayRoot, type OverlayRootEmit, type OverlayRootProps, type PopupConnection, type PopupFactoryOptions,
} from './overlay-root.js'

interface EditableConnection extends Omit<PopupConnection, 'syncControlledValue' | 'handleEvent' | 'refresh' | 'syncBehavior' | 'syncDisabled' | 'syncGesture'> {
  syncPopup(popup: HTMLElement | undefined, options?: ChoicePopupOptions): void
  handleEvent(event: 'close', cause?: PopupEventCause): boolean
  render(): void
}

/** The list a new connection starts with; the overlay root attaches a popup by itself. */
export interface EditableInlineList {
  readonly popup?: HTMLElement
  readonly manageVisibility: false
}

export interface EditableChoiceFamily<Connection extends EditableConnection> {
  readonly scope: string
  readonly disabled: () => boolean
  /** The list is part of the surrounding content: it has no layer and no placement. */
  readonly inline?: () => boolean
  /** Runs as soon as a change is taken over, before the connection it replaces goes. */
  readonly prepare?: () => void
  /** Reads what the next connection takes over from this one. */
  readonly retire?: (connection: Connection) => void
  /** Undefined while the input is not mounted. */
  connect(list: EditableInlineList): Connection | undefined
  syncOpen(connection: Connection, open: boolean): Result<unknown>
  /** Takes over what the connection now holds. */
  publish(connection: Connection): void
}

export interface EditableChoicePopup<Connection extends EditableConnection> {
  readonly overlay: OverlayRoot
  /** The context for the parts; the Content of an inline list registers with the control instead of a layer. */
  readonly context: OverlayContext
  readonly inline: Readonly<ShallowRef<boolean>>
  /** The mounted Content. */
  readonly element: Readonly<ShallowRef<HTMLElement | undefined>>
  composing(): boolean
  connection(): Connection | undefined
  /** Whether a popup is attached, so that the overlay root passes on a controlled open state. */
  attached(): boolean
  /** Call from the connection's `onUpdate`. */
  update(): void
  /** Replaces the connection for options it cannot take over; waits until a composition has ended. */
  rebuild(): void
  /** Replaces the connection for another input, which has no composition to wait for. */
  replaceInput(): void
  setComposing(composing: boolean): void
  /** Drops the connection now and keeps the open state. A new one follows. */
  drop(): void
  /** Drops the connection, runs `restore`, and connects again with this open state, as a form reset does. */
  reset(open: boolean, restore: () => void): void
  requestClose(reason?: LayerCloseReason): void
}

export function useEditableChoicePopup<Connection extends EditableConnection>(
  family: EditableChoiceFamily<Connection>, props: OverlayRootProps, emit: OverlayRootEmit,
): EditableChoicePopup<Connection> {
  let connection: Connection | undefined
  /** The overlay root's listener while a popup is attached. */
  let notify: (() => void) | undefined
  /** True while the connection still has the options of an earlier render. */
  let stale = false
  let composing = false, waiting = false
  let compositionTimer: ReturnType<typeof setTimeout> | undefined
  const mounted = shallowRef(false)
  const compositionSettled = shallowRef(0)
  const inline = shallowRef(family.inline?.() === true)
  const element = shallowRef<HTMLElement>()

  const release = (): void => {
    const current = connection
    connection = undefined
    current?.disconnect()
  }
  const build = (): void => {
    if (connection !== undefined) { family.retire?.(connection); release() }
    connection = family.connect({ manageVisibility: false, ...(inline.value && element.value !== undefined ? { popup: element.value } : {}) })
    stale = false
    if (connection !== undefined) family.publish(connection)
  }
  const create = (options: PopupFactoryOptions): PopupConnection | undefined => {
    if (stale || connection === undefined) build()
    const current = connection
    if (current === undefined) return undefined
    const {
      root, trigger: _trigger, open: _open, defaultOpen: _defaultOpen, disabled: _disabled, onOpenChange: _change, onOpenChangeRequest: _request,
      onAnchorPositioned: _positioned, onUpdate, ...popup
    } = options
    try { current.syncPopup(root, popup) }
    catch (error) {
      try { current.syncPopup(undefined) } catch { /* Preserve the attachment failure. */ }
      throw error
    }
    notify = onUpdate
    return {
      getActive: () => current.getActive(),
      suspend: () => { current.suspend() },
      resume: () => { current.resume() },
      getSnapshot: () => current.getSnapshot(),
      getLayerOrder: () => current.getLayerOrder(),
      subscribeLayerPresentation: (listener) => current.subscribeLayerPresentation(listener),
      completeLayerExit: (generation) => current.completeLayerExit(generation),
      syncLayerHost: (host) => current.syncLayerHost(host),
      syncLayerParent: (parent) => current.syncLayerParent(parent),
      syncDismissal: (dismissal) => current.syncDismissal(dismissal),
      syncPosition: (position) => { current.syncPosition?.(position) },
      syncControlledValue: (open) => {
        const result = family.syncOpen(current, open)
        return result.ok ? okResult(undefined) : result
      },
      handleEvent: (event, cause) => event === 'close' && current.handleEvent('close', cause),
      refresh: () => { current.render() },
      prepareMove: () => { current.prepareMove() },
      completeMove: (restoreFocus) => { current.completeMove(restoreFocus) },
      disconnect: () => {
        notify = undefined
        current.syncPopup(undefined)
        if (stale) settle.schedule()
      },
    }
  }
  const overlay = useOverlayRoot({
    scope: family.scope, triggerMode: 'click', positioned: true, disabled: family.disabled, create,
  }, props, emit)
  const { active, open } = overlay.context
  // With content to attach, the overlay root connects both; without it only the control needs a connection.
  const connectControl = (): void => { if (mounted.value && stale && notify === undefined && active.value) build() }
  const settle = useNextTickTask(connectControl)
  const placeList = (): void => {
    const next = family.inline?.() === true
    if (inline.value === next) return
    inline.value = next
    overlay.context.registerElement('content', next ? undefined : element.value)
  }
  const replace = (): void => {
    waiting = false
    family.prepare?.()
    stale = true
    placeList()
    overlay.reconnect()
    settle.schedule()
  }
  const endComposition = (): void => {
    composing = false
    if (compositionTimer !== undefined) clearTimeout(compositionTimer)
    compositionTimer = undefined
  }
  watch(compositionSettled, () => { if (waiting && !composing) replace() })
  // The overlay root suspends an attached popup together with its control; without one the control follows here.
  watch(active, (next) => {
    if (!mounted.value) return
    if (!next) {
      connection?.suspend()
      endComposition()
      if (waiting) replace()
      return
    }
    if (notify === undefined && (stale || connection === undefined)) { stale = true; build(); return }
    connection?.resume()
    if (stale) overlay.reconnect()
  }, { flush: 'sync' })
  onMounted(() => {
    mounted.value = true
    stale = true
    connectControl()
  })
  onBeforeUnmount(() => {
    mounted.value = false
    waiting = false
    endComposition()
    release()
  })
  return {
    overlay, inline, element,
    composing: () => composing,
    context: {
      ...overlay.context,
      // The Content may carry an id of its own.
      controls: computed(() => mounted.value ? element.value?.id : undefined),
      position: computed(() => !inline.value && overlay.context.position.value),
      placement: computed(() => inline.value ? undefined : overlay.context.placement.value),
      registerElement: (part, node) => {
        if (part !== 'content') { overlay.context.registerElement(part, node); return }
        if (element.value === node) return
        element.value = node
        if (inline.value) connection?.syncPopup(node)
        else overlay.context.registerElement('content', node)
      },
    },
    connection: () => connection,
    attached: () => notify !== undefined,
    update: () => {
      if (connection === undefined) return
      family.publish(connection)
      notify?.()
    },
    rebuild: () => {
      if (!mounted.value) return
      if (composing || waiting) waiting = true
      else replace()
    },
    replaceInput: () => {
      if (!mounted.value) return
      endComposition()
      replace()
    },
    setComposing: (next) => {
      composing = next
      if (next || !waiting || compositionTimer !== undefined) return
      // The input event that commits the composition may follow its end.
      compositionTimer = setTimeout(() => {
        compositionTimer = undefined
        if (!composing) compositionSettled.value += 1
      }, 0)
    },
    drop: () => {
      overlay.resetOpen(open.value)
      release()
      stale = true
      settle.schedule()
    },
    reset: (next, restore) => {
      endComposition()
      waiting = false
      overlay.resetOpen(next)
      release()
      restore()
      stale = true
      connectControl()
    },
    requestClose: (reason) => {
      if (notify !== undefined || connection === undefined) overlay.requestClose(reason)
      else connection.handleEvent('close', { reason })
    },
  }
}
