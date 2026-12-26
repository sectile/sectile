import type { AnchorElement, PopupAnchorPositionedHandler, PositionOptions, PositionRect } from '../../position.js'
import { assertPositionOptions, createPosition, manualPositionConnection, snapshotPositionRect, type DOMPositionOptions, type PositionConnection } from '../position/position.connection.js'
import { getDOMLayerManager } from '../layer/manager.js'
import type { AnchorVisibility } from '../position/anchor-measurement.js'
import type { CreateAnchorFocus } from './anchor-focus.js'
import { createAnchorHiding, type AnchorHiding } from './anchor-hiding.js'
import type { AnchorHiddenPolicy } from './anchor-visibility.js'
import type { OverlayPlacementStrategy } from './capability.contracts.js'

export { snapshotPositionRect } from '../position/position.connection.js'
export type { AnchorHiddenPolicy } from './anchor-visibility.js'

/** Positioning of a surface that also says what happens while its anchor cannot be seen. */
export interface AnchoredPositionOptions extends PositionOptions {
  /** `keep` leaves it in place, `hide` hides it until the anchor returns, `close` asks to close it. */
  readonly whenAnchorHidden?: AnchorHiddenPolicy
}

/** Replacement positioning options. Omitted fields use the construction defaults. */
export interface PopupPositionOptions extends AnchoredPositionOptions {
  readonly position?: boolean
  /** Omit to retain the reference; null restores the original trigger fallback. */
  readonly anchor?: AnchorElement | null
  /** Omit to retain the viewport snapshot; null restores live element geometry. */
  readonly anchorRect?: PositionRect | null
}

/** Construction options of an anchored surface. The anchor owns geometry and defaults to the trigger. */
export interface AnchoredOptions extends AnchoredPositionOptions {
  readonly anchor?: AnchorElement
  /** Viewport snapshot; trigger/anchor remains the document and lifecycle context. */
  readonly anchorRect?: PositionRect
  readonly arrow?: HTMLElement
  readonly position?: boolean
  readonly onAnchorPositioned?: PopupAnchorPositionedHandler
}

export interface AnchoredSurface {
  readonly root: HTMLElement
  readonly trigger?: AnchorElement | undefined
  /** The accepted open state of the family. */
  readonly open: () => boolean
  /** The family's `whenAnchorHidden` when the options omit it. */
  readonly whenAnchorHidden: AnchorHiddenPolicy
  /** Given by a family that can hold focus. */
  readonly focus?: CreateAnchorFocus | undefined
  /** Runs after each placement, for work that needs the surface to be measurable. */
  readonly onPositioned?: (() => void) | undefined
  /** Live geometry inside the anchor, such as a text caret. The anchor itself still decides what is visible. */
  readonly measure?: (() => PositionRect) | undefined
}

export interface AnchoredPlacement extends OverlayPlacementStrategy {
  /** The element the surface is positioned against. */
  readonly anchor: AnchorElement | undefined
  /** Positions an open surface, and pauses or releases the engine of a closed one. */
  reconcile(): void
  sync(options: PopupPositionOptions): void
  /** Replaces the viewport rectangle the surface is placed against; undefined restores live element geometry. */
  place(rect: PositionRect | undefined): void
}

/** A surface placed against an element or a viewport rectangle by the position engine. */
export function createAnchoredPlacement(surface: AnchoredSurface, options: AnchoredOptions): AnchoredPlacement {
  const { root, trigger } = surface
  const arrow = options.arrow
  const onAnchorPositioned = options.onAnchorPositioned
  let reference = options.anchor ?? trigger
  let anchorRect = snapshotPositionRect(options.anchorRect)
  let pending: AnchorElement | undefined
  let connected = false
  /** The surface came from another placement and is placed without being concealed first. */
  let shown = false
  let hiding: AnchorHiding | undefined
  let settled: (() => void) | undefined
  const onPositioned = (): void => { surface.onPositioned?.(); settled?.() }
  const policyOf = (next: PopupPositionOptions): AnchorHiddenPolicy => {
    const policy = next.whenAnchorHidden ?? surface.whenAnchorHidden
    if (policy !== 'keep' && policy !== 'hide' && policy !== 'close') throw new TypeError('whenAnchorHidden must be keep, hide or close.')
    return policy
  }
  let policy = policyOf(options)
  // An anchor that was never in the document is unseen rather than removed.
  let attached: AnchorElement | undefined
  const report = (visibility: AnchorVisibility): void => {
    hiding?.visibility(visibility === 'removed' && attached !== reference ? 'hidden' : visibility)
  }
  const attach = (): void => { if (reference?.isConnected === true) attached = reference }

  const positionOptions = (next: PopupPositionOptions): DOMPositionOptions => ({
    root,
    reference,
    anchorRect,
    measureAnchorRect: surface.measure,
    arrow,
    side: next.side,
    align: next.align,
    sideOffset: next.sideOffset,
    collisionPadding: typeof next.collisionPadding === 'object' ? {
      ...(next.collisionPadding.top === undefined ? {} : { top: next.collisionPadding.top }),
      ...(next.collisionPadding.right === undefined ? {} : { right: next.collisionPadding.right }),
      ...(next.collisionPadding.bottom === undefined ? {} : { bottom: next.collisionPadding.bottom }),
      ...(next.collisionPadding.left === undefined ? {} : { left: next.collisionPadding.left }),
    } : next.collisionPadding,
    collisionBoundary: next.collisionBoundary,
    avoidCollisions: next.avoidCollisions,
    flip: next.flip,
    shift: next.shift,
    arrowPadding: next.arrowPadding,
    onAnchorVisibility: policy === 'keep' ? undefined : report,
    onPositioned,
    strategy: next.strategy,
    tracking: next.tracking,
  })

  let position: PositionConnection = options.position === false ? manualPositionConnection
    : createPosition(positionOptions(options as PopupPositionOptions))

  const notifyAnchorPositioned = (target: AnchorElement): void => {
    if (pending !== target) return
    pending = undefined
    if (connected && surface.open() && !root.hidden && root.isConnected && target.isConnected && target.getClientRects().length > 0) {
      onAnchorPositioned?.(target)
    }
  }

  const reconcile = (): void => {
    if (!connected) return
    if (surface.open()) {
      attach()
      const present = shown
      shown = false
      position.update(present)
      return
    }
    pending = undefined
    shown = false
    hiding?.reset()
    // A retained exit keeps its last placement while retirement cancels pending work.
    if (root.hidden) position.disconnect()
    else position.pause()
  }

  const release = (retain: boolean): void => {
    connected = false
    pending = undefined
    if (retain) position.pause()
    else position.disconnect()
    hiding?.reset()
    hiding = undefined
    settled = undefined
  }

  return {
    placement: 'anchored',
    get anchor() { return reference },
    available: () => reference !== undefined || position === manualPositionConnection,
    connect(host) {
      connected = true
      shown = host.shown
      settled = host.positioned
      hiding = createAnchorHiding(host, {
        anchor: () => reference,
        fallback: () => trigger ?? reference,
        policy: () => policy,
        remeasure: () => { position.update() },
        focus: surface.focus,
      })
    },
    reconcile,
    place(rect) {
      anchorRect = snapshotPositionRect(rect)
      position.syncAnchorRect(anchorRect, connected)
    },
    retain: () => { release(true) },
    disconnect: () => { release(false) },
    sync(next) {
      getDOMLayerManager(root).assertWritable()
      assertPositionOptions(next)
      if (next.position !== undefined && typeof next.position !== 'boolean') throw new TypeError('Position opt-out must be boolean.')
      const anchor = next.anchor
      if (anchor != null && (anchor.nodeType !== 1 || typeof anchor.getBoundingClientRect !== 'function' || anchor.ownerDocument == null)) {
        throw new TypeError('Popup anchor must be an element reference or null.')
      }
      const nextPolicy = policyOf(next)
      const target = anchor === null ? trigger : anchor ?? reference
      const rect = next.anchorRect === undefined ? anchorRect : snapshotPositionRect(next.anchorRect)
      const open = surface.open()
      if (onAnchorPositioned === undefined || !connected || !open || next.position === false) pending = undefined
      else if (target !== reference) pending = target
      reference = target
      anchorRect = rect
      policy = nextPolicy
      attach()
      // Nothing measures any more, so nothing would ever show it again.
      if (next.position === false || policy === 'keep') hiding?.reset()
      if (next.position === false) {
        position.disconnect()
        position = manualPositionConnection
        return
      }
      const replacement = positionOptions(next)
      const notify = target !== undefined && pending === target ? () => notifyAnchorPositioned(target) : undefined
      if (position === manualPositionConnection) position = createPosition(replacement, notify)
      else position.reconfigure(replacement, notify)
      if (connected) position.update()
    },
  }
}
