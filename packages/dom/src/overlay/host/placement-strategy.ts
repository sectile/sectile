import type { OverlayPlacementStrategy } from './capability.contracts.js'

export const freePlacement: OverlayPlacementStrategy = Object.freeze({ placement: 'free' })
export const edgePlacementStrategy: OverlayPlacementStrategy = Object.freeze({ placement: 'edge' })
export const anchoredPlacement: OverlayPlacementStrategy = Object.freeze({ placement: 'anchored' })
