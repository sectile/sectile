import type { Insets, Rect, RectAlign, RectSide } from '@sectile/core/geometry'
import type { AnchorElement } from './internal/anchor-element.js'

export type { AnchorElement } from './internal/anchor-element.js'

export type PositionSide = RectSide
export type PositionAlign = RectAlign
export type PositionPadding = number | Partial<Insets>
export type PositionBoundary = 'viewport' | Element
export type PositionStrategy = 'absolute' | 'fixed'
export type PositionTracking = 'events' | 'animation-frame'
/** A viewport CSS-pixel snapshot. Zero dimensions represent a point. */
export type PositionRect = Rect

/** Runs once when an open popup commits a new element anchor. */
export type PopupAnchorPositionedHandler = (anchor: AnchorElement) => void

export interface PositionOptions {
  readonly side?: PositionSide
  readonly align?: PositionAlign
  readonly sideOffset?: number
  readonly collisionPadding?: PositionPadding
  readonly collisionBoundary?: PositionBoundary
  readonly avoidCollisions?: boolean
  /** Overrides the flip policy inherited from avoidCollisions. */
  readonly flip?: boolean
  /** Overrides cross-axis shifting inherited from avoidCollisions. */
  readonly shift?: boolean
  readonly arrowPadding?: number
  readonly strategy?: PositionStrategy
  readonly tracking?: PositionTracking
}
