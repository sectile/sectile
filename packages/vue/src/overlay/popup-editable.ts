/**
 * What the controls with a text input share: a connection that lives as long as the input, and a popup that the overlay
 * root attaches to it only while the content is mounted. Text, listeners and a composition stay with the input.
 */
import { computed, nextTick, onBeforeUnmount, onMounted, shallowRef, watch, type ShallowRef } from 'vue'
import { replaceConnection } from '@sectile/dom/connection'
import type { LayerCloseReason, PopupEventCause } from '@sectile/dom/dialog'
import type { ChoicePopupOptions } from '@sectile/dom/combobox'
import { okResult, type Result } from '@sectile/core/result'
import { useEditHold } from '../internal/edit-hold.js'
import type { CreateSheet } from './sheet.js'
import {
  useOverlayRoot, type OverlayContext, type OverlayRoot, type OverlayRootEmit, type OverlayRootProps, type PopupConnection, type PopupFactoryOptions,
} from './overlay-root.js'

export interface EditableConnection extends Omit<PopupConnection, 'syncControlledValue' | 'handleEvent' | 'refresh' | 'syncBehavior' | 'syncDisabled' | 'syncGesture'> {
  handleEvent(event: 'close', cause?: PopupEventCause): boolean
}

/** The mounted parts of a popup. */
export interface EditablePopupParts {
  readonly root: HTMLElement
  readonly trigger?: HTMLElement
  readonly anchor?: HTMLElement
  readonly list?: HTMLElement
}

/** The list a new connection starts with; the overlay root attaches a popup by itself. */
export interface EditableInlineList {
  readonly popup?: HTMLElement
  readonly manageVisibility: false
}

interface EditablePopupOperations<Connection> {
  /** False while a part the family needs is not mounted. */
  attach(connection: Connection, parts: EditablePopupParts, options: ChoicePopupOptions): boolean
  detach(connection: Connection): void
  /** Projects the popup again after its content changed. */
  render(connection: Connection): void
}

/** For a connection whose popup is one element. */
export const listPopupOperations = {
  attach: (connection, { root }, options) => { connection.syncPopup(root, options); return true },
  detach: (connection) => { connection.syncPopup(undefined) },
  render: (connection) => { connection.render() },
} satisfies EditablePopupOperations<{ syncPopup(popup: HTMLElement | undefined, options?: ChoicePopupOptions): void; render(): void }>

export interface EditableChoiceFamily<Connection extends EditableConnection> extends EditablePopupOperations<Connection> {
  readonly scope: string
  readonly disabled: () => boolean
  /** The list is part of the surrounding content: it has no layer and no placement. */
  readonly inline?: () => boolean
  /** Only for a control whose input need not stay usable while the popup is a modal sheet. */
  readonly sheet?: CreateSheet
  /** Runs as soon as a change is taken over, before the connection it replaces goes. */
  readonly prepare?: () => void
  /** Reads what the next connection takes over from this one. */
  readonly retire?: (connection: Connection) => void
  /** Undefined while the input is not mounted. */
  connect(list: EditableInlineList): Connection | undefined
  syncOpen(connection: Connection, open: boolean): Result<unknown, string>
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
  editing(): boolean
  connection(): Connection | undefined
  /** Whether a popup is attached, so that the overlay root passes on a controlled open state. */
  attached(): boolean
  /** Whether the connection still has the options of an earlier render, because the one that replaces it is due. */
  stale(): boolean
  /** Call from the connection's `onUpdate`. */
  update(): void
  /** Replaces the connection for options it cannot take over; waits until an edit has ended. */
  rebuild(): void
  /** Replaces the connection for another input, which has no edit to wait for. */
  replaceInput(): void
  /** Whether replacing the connection now would disturb an input, as during a composition. */
  setEditing(editing: boolean): void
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
  let stale = false
  const mounted = shallowRef(false)
  const inline = shallowRef(family.inline?.() === true)
  const element = shallowRef<HTMLElement>()

  const release = (): void => {
    const current = connection
    connection = undefined
    current?.disconnect()
  }
  const build = (): void => replaceConnection(() => {
    if (connection !== undefined) { family.retire?.(connection); release() }
    connection = family.connect({ manageVisibility: false, ...(inline.value && element.value !== undefined ? { popup: element.value } : {}) })
    stale = false
    if (connection !== undefined) family.publish(connection)
  })
  const create = (options: PopupFactoryOptions): PopupConnection | undefined => {
    if (stale || connection === undefined) build()
    const current = connection
    if (current === undefined) return undefined
    const {
      root, trigger, list, open: _open, defaultOpen: _defaultOpen, disabled: _disabled, onOpenChange: _change, onOpenChangeRequest: _request,
      onAnchorPositioned: _positioned, onUpdate, ...popup
    } = options
    const parts: EditablePopupParts = {
      root, ...(trigger === undefined ? {} : { trigger }), ...(list === undefined ? {} : { list }),
      ...(popup.anchor === undefined ? {} : { anchor: popup.anchor }),
    }
    try { if (!family.attach(current, parts, popup)) return undefined }
    catch (error) {
      try { family.detach(current) } catch { /* Preserve the attachment failure. */ }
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
      ...(current.syncPlacement === undefined ? {} : { syncPlacement: current.syncPlacement.bind(current) }),
      syncControlledValue: (open) => {
        const result = family.syncOpen(current, open)
        return result.ok ? okResult(undefined) : result
      },
      handleEvent: (event, cause) => event === 'close' && current.handleEvent('close', cause),
      refresh: () => { family.render(current) },
      prepareMove: () => { current.prepareMove() },
      completeMove: (restoreFocus) => { current.completeMove(restoreFocus) },
      disconnect: () => {
        notify = undefined
        family.detach(current)
        if (stale) settling.value = true
      },
    }
  }
  const overlay = useOverlayRoot({
    scope: family.scope, triggerMode: 'click', positioned: true, disabled: family.disabled, create,
    ...(family.sheet === undefined ? {} : { sheet: family.sheet }),
  }, props, emit)
  const { active, open } = overlay.context
  // With content to attach, the overlay root connects both; without it only the control needs a connection.
  const connectControl = (): void => { if (mounted.value && stale && notify === undefined && active.value) build() }
  // A watcher hands a failed connection to the error handling of the app.
  const settling = shallowRef(false)
  watch(settling, async (due) => {
    if (!due) return
    await nextTick()
    settling.value = false
    connectControl()
  }, { flush: 'post' })
  const placeList = (): void => {
    const next = family.inline?.() === true
    if (inline.value === next) return
    inline.value = next
    overlay.context.registerElement('content', next ? undefined : element.value)
  }
  const replace = (): void => {
    family.prepare?.()
    stale = true
    placeList()
    overlay.reconnect()
    settling.value = true
  }
  const hold = useEditHold(replace)
  // The overlay root suspends an attached popup together with its control; without one the control follows here.
  watch(active, (next) => {
    if (!mounted.value) return
    if (!next) {
      connection?.suspend()
      if (hold.end()) replace()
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
    release()
  })
  return {
    overlay, inline, element,
    editing: hold.active,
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
        if (!inline.value) overlay.context.registerElement('content', node)
        else if (connection !== undefined) {
          if (node === undefined) family.detach(connection)
          else family.attach(connection, { root: node }, {})
        }
      },
    },
    connection: () => connection,
    attached: () => notify !== undefined,
    stale: () => stale,
    update: () => {
      if (connection === undefined) return
      family.publish(connection)
      notify?.()
    },
    rebuild: () => { if (mounted.value) hold.request() },
    replaceInput: () => {
      if (!mounted.value) return
      hold.end()
      replace()
    },
    setEditing: hold.set,
    drop: () => {
      overlay.resetOpen(open.value)
      release()
      stale = true
      settling.value = true
    },
    reset: (next, restore) => {
      if (hold.end()) family.prepare?.()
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
