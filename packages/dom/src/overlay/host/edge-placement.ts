import type { SwipeGesture, SwipeSide } from '../swipe-gesture.js'
import type { OverlayPlacementStrategy } from './capability.contracts.js'

export interface EdgePlacementOptions {
  readonly side: () => SwipeSide
  readonly open: () => boolean
  /** Elements that show the side and the movement, such as the surface and its backdrop. */
  readonly painted: readonly HTMLElement[]
  /** Absent for an edge surface that cannot be swiped, so this module carries no gesture code. */
  readonly swipe?: SwipeGesture | undefined
  readonly swipeEnabled?: boolean | undefined
}

export interface EdgePlacement extends OverlayPlacementStrategy {
  /** Returns a moving surface and listens, or stops listening, from here on. */
  setSwipeEnabled(enabled: boolean): void
}

/** A surface attached to one edge of the viewport. It owns the side projection and the gesture's lifetime. */
export function createEdgePlacement(options: EdgePlacementOptions): EdgePlacement {
  const { painted, swipe } = options
  let enabled = options.swipeEnabled === true
  let connected = false
  let wasOpen = false
  let projected: SwipeSide | undefined

  const update = (): void => {
    if (!connected) return
    const open = options.open(), side = options.side()
    if ((open !== wasOpen && (open || swipe?.pressed)) || side !== projected) swipe?.reset(painted)
    wasOpen = open
    projected = side
    const direction = side === 'top' ? 'up' : side === 'bottom' ? 'down' : side
    for (const element of painted) {
      element.setAttribute('data-side', side)
      element.setAttribute('data-swipe-direction', direction)
    }
  }

  return {
    placement: 'edge',
    connect() {
      connected = true
      swipe?.setEnabled(enabled)
      update()
    },
    update,
    retain() {
      connected = false
      swipe?.setEnabled(false)
    },
    disconnect() {
      connected = false
      try { swipe?.setEnabled(false) }
      finally {
        swipe?.reset(painted)
        for (const element of painted) {
          element.removeAttribute('data-side')
          element.removeAttribute('data-swipe-direction')
        }
      }
    },
    setSwipeEnabled(next) {
      enabled = next
      swipe?.reset(painted)
      if (connected) swipe?.setEnabled(next)
      update()
    },
  }
}
