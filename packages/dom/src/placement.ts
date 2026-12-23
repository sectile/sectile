/**
 * Placements a connected overlay can change to with `syncPlacement`. A value only holds settings, which are checked when
 * it is used, and brings the code of its placement with it.
 */
import { createEdgeSwitch, type EdgePlacementSource, type EdgeSwipeSource } from './overlay/host/edge-switch.js'
import { createSurfaceSwipe, resolveSwipeThresholds } from './overlay/surface-swipe.js'
import type { EdgePlacement } from './overlay/host/capability.contracts.js'
import type { SwipeSide } from './overlay/swipe-gesture.js'

export type { EdgePlacement, PlacementErrorCode, PlacementOptions, PlacementSwitchable } from './overlay/host/capability.contracts.js'

declare const opaque: unique symbol

export type PlacementSide = SwipeSide

/** Made by `swipeToDismiss`. */
export interface SwipeToDismiss { readonly [opaque]: 'swipe' }

export interface EdgePlacementOptions {
  /** Default `bottom`. */
  readonly side?: PlacementSide | undefined
  /** Lets the user close the overlay by swiping it towards its edge. */
  readonly swipe?: SwipeToDismiss | undefined
}

export interface SwipeToDismissOptions {
  /** Distance in CSS pixels after which releasing closes. Default 80. */
  readonly threshold?: number | undefined
  /** Speed in CSS pixels per millisecond at which a shorter swipe closes. Default 0.5. */
  readonly velocityThreshold?: number | undefined
}

/** Presents the overlay at an edge of the viewport. */
export function edgePlacement({ side = 'bottom', swipe }: EdgePlacementOptions = {}): EdgePlacement {
  const source: EdgePlacementSource = { side, swipe: swipe as unknown as EdgeSwipeSource | undefined, createSwitch: createEdgeSwitch }
  return Object.freeze(source) as unknown as EdgePlacement
}

export function swipeToDismiss({ threshold, velocityThreshold }: SwipeToDismissOptions = {}): SwipeToDismiss {
  const source: EdgeSwipeSource = { create: createSurfaceSwipe, resolve: () => resolveSwipeThresholds(threshold, velocityThreshold) }
  return Object.freeze(source) as unknown as SwipeToDismiss
}
