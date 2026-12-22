import type { PositionOptions, PositionRect } from '../../position.js'
import type { AnchorVisibility } from './anchor-measurement.js'
export { assertPositionOptions, snapshotPositionRect } from './engine.js'
import {
  createPositionEngine,
  snapshotPositionRect,
  type PositionEngineConnection,
} from './engine.js'

export interface DOMPositionOptions {
  readonly root: HTMLElement
  readonly onPositioned?: (() => void) | undefined
  readonly reference?: HTMLElement | undefined
  readonly anchorRect?: PositionRect | undefined
  /** Internal live geometry owner; unavailable geometry hides the floating surface. */
  readonly measureAnchorRect?: (() => PositionRect | undefined) | undefined
  readonly arrow?: HTMLElement | undefined
  readonly side?: PositionOptions['side'] | undefined
  readonly align?: PositionOptions['align'] | undefined
  readonly sideOffset?: PositionOptions['sideOffset'] | undefined
  readonly collisionPadding?: PositionOptions['collisionPadding'] | undefined
  readonly collisionBoundary?: PositionOptions['collisionBoundary'] | undefined
  readonly avoidCollisions?: PositionOptions['avoidCollisions'] | undefined
  readonly flip?: PositionOptions['flip'] | undefined
  readonly shift?: PositionOptions['shift'] | undefined
  readonly arrowPadding?: PositionOptions['arrowPadding'] | undefined
  readonly hideWhenDetached?: PositionOptions['hideWhenDetached'] | undefined
  /** Internal; its presence measures the anchor on each update. */
  readonly onAnchorVisibility?: ((visibility: AnchorVisibility) => void) | undefined
  readonly strategy?: PositionOptions['strategy'] | undefined
  readonly tracking?: PositionOptions['tracking'] | undefined
}

export interface PositionConnection {
  update(): void
  reconfigure(options: DOMPositionOptions, onFirstPositioned?: () => void): void
  syncAnchorRect(rect: PositionRect | undefined): void
  pause(): void
  disconnect(): void
}

export const manualPositionConnection: PositionConnection = Object.freeze({
  update(): void {},
  reconfigure(): void {},
  syncAnchorRect(): void {},
  pause(): void {},
  disconnect(): void {},
})

export function createPosition(initial: DOMPositionOptions, notify?: () => void): PositionConnection {
  let options = initial
  let engine: PositionEngineConnection | undefined
  let retainedProjection: (() => void) | undefined
  let onFirstPositioned = notify
  let anchorRect = options.anchorRect

  const clearRetainedProjection = (): void => {
    const clear = retainedProjection
    retainedProjection = undefined
    clear?.()
  }
  const disconnect = (): void => {
    const current = engine
    engine = undefined
    onFirstPositioned = undefined
    try { current?.disconnect() }
    finally { clearRetainedProjection() }
  }
  const pause = (): void => {
    const current = engine
    engine = undefined
    onFirstPositioned = undefined
    if (current === undefined) return
    // A replacement that has not projected yet does not supersede the retained owner.
    if (retainedProjection === undefined) retainedProjection = current.retire()
    else current.disconnect()
  }
  const update = (): void => {
    const reference = options.reference
    if (options.root.hidden || reference === undefined || !canPosition(options.root, reference)) {
      disconnect()
      return
    }
    if (engine === undefined) {
      engine = createPositionEngine(
        { ...options, reference, anchorRect },
        retainedProjection === undefined ? undefined : clearRetainedProjection,
        onFirstPositioned,
        // Keep the old projection until the newly selected route positions the root.
        () => { pause(); update() },
      )
      onFirstPositioned = undefined
      engine.connect()
      return
    }
    engine.update()
  }

  return Object.freeze({
    update,
    pause,
    disconnect,
    reconfigure(next: DOMPositionOptions, notify?: () => void): void {
      pause()
      options = next
      anchorRect = next.anchorRect
      onFirstPositioned = notify
    },
    syncAnchorRect(rect: PositionRect | undefined): void {
      const next = snapshotPositionRect(rect)
      disconnect()
      anchorRect = next
      update()
    },
  })
}

function canPosition(root: HTMLElement, reference: HTMLElement): boolean {
  const document = root.ownerDocument
  return document !== undefined
    && document.defaultView != null
    && document === reference.ownerDocument
    && typeof root.getBoundingClientRect === 'function'
    && typeof reference.getBoundingClientRect === 'function'
}
