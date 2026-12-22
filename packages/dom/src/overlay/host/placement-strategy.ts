import type { OverlayPlacementStrategy } from './capability.contracts.js'

export const freePlacement: OverlayPlacementStrategy = Object.freeze({ placement: 'free' })
export const anchoredPlacement: OverlayPlacementStrategy = Object.freeze({ placement: 'anchored' })
