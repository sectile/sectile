import type { PopupAnchorPositionedHandler, PositionOptions, PositionRect } from '../../position.js'
import { assertPositionOptions, createPosition, manualPositionConnection, snapshotPositionRect, type DOMPositionOptions, type PositionConnection } from '../position/position.connection.js'
import { assertPopupWritable } from '../popup/popup.connection.js'
import type { OverlayPlacementStrategy } from './capability.contracts.js'

export { snapshotPositionRect } from '../position/position.connection.js'

/** Replacement positioning options. Omitted fields use the construction defaults. */
export interface PopupPositionOptions extends PositionOptions {
  readonly position?: boolean
  /** Omit to retain the reference; null restores the original trigger fallback. */
  readonly anchor?: HTMLElement | null
  /** Omit to retain the viewport snapshot; null restores live element geometry. */
  readonly anchorRect?: PositionRect | null
}

/** Construction options of an anchored surface. The anchor owns geometry and defaults to the trigger. */
export interface AnchoredOptions extends PositionOptions {
  readonly anchor?: HTMLElement
  /** Viewport snapshot; trigger/anchor remains the document and lifecycle context. */
  readonly anchorRect?: PositionRect
  readonly arrow?: HTMLElement
  readonly position?: boolean
  readonly onAnchorPositioned?: PopupAnchorPositionedHandler
}

export interface AnchoredSurface {
  readonly root: HTMLElement
  readonly trigger?: HTMLElement | undefined
  /** The accepted open state of the family. */
  readonly open: () => boolean
}

export interface AnchoredPlacement extends OverlayPlacementStrategy {
  /** The element the surface is positioned against. */
  readonly anchor: HTMLElement | undefined
  /** Positions an open surface, and pauses or releases the engine of a closed one. */
  reconcile(): void
  sync(options: PopupPositionOptions): void
}

/** A surface placed against an element or a viewport rectangle by the position engine. */
export function createAnchoredPlacement(surface: AnchoredSurface, options: AnchoredOptions): AnchoredPlacement {
  const { root, trigger } = surface
  const arrow = options.arrow
  const onAnchorPositioned = options.onAnchorPositioned
  let reference = options.anchor ?? trigger
  let anchorRect = snapshotPositionRect(options.anchorRect)
  let pending: HTMLElement | undefined
  let connected = false

  const positionOptions = (next: PopupPositionOptions): DOMPositionOptions => ({
    root,
    reference,
    anchorRect,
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
    hideWhenDetached: next.hideWhenDetached,
    strategy: next.strategy,
    tracking: next.tracking,
  })

  let position: PositionConnection = options.position === false ? manualPositionConnection
    : createPosition(positionOptions(options as PopupPositionOptions))

  const notifyAnchorPositioned = (target: HTMLElement): void => {
    if (pending !== target) return
    pending = undefined
    if (connected && surface.open() && !root.hidden && root.isConnected && target.isConnected && target.getClientRects().length > 0) {
      onAnchorPositioned?.(target)
    }
  }

  const reconcile = (): void => {
    if (!connected) return
    if (surface.open()) {
      position.update()
      return
    }
    pending = undefined
    // A retained exit keeps its last placement while retirement cancels pending work.
    if (root.hidden) position.disconnect()
    else position.pause()
  }

  return {
    placement: 'anchored',
    get anchor() { return reference },
    connect() { connected = true },
    reconcile,
    disconnect() {
      connected = false
      pending = undefined
      position.disconnect()
    },
    sync(next) {
      assertPopupWritable(root)
      assertPositionOptions(next)
      if (next.position !== undefined && typeof next.position !== 'boolean') throw new TypeError('Position opt-out must be boolean.')
      const anchor = next.anchor
      if (anchor != null && (anchor.nodeType !== 1 || typeof anchor.getBoundingClientRect !== 'function' || anchor.ownerDocument == null)) {
        throw new TypeError('Popup anchor must be an element reference or null.')
      }
      const target = anchor === null ? trigger : anchor ?? reference
      const rect = next.anchorRect === undefined ? anchorRect : snapshotPositionRect(next.anchorRect)
      const open = surface.open()
      if (onAnchorPositioned === undefined || !connected || !open || next.position === false) pending = undefined
      else if (target !== reference) pending = target
      reference = target
      anchorRect = rect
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
