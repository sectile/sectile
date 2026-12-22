import type { ExtractPropTypes, PropType, WatchSource } from 'vue'
import type { AnchoredPositionOptions, AnchorHiddenPolicy } from '@sectile/dom/popover'
import type { PositionOptions, PositionSide, PositionAlign, PositionPadding, PositionBoundary, PositionStrategy, PositionTracking } from '@sectile/dom/position'

// Framework declarations and transport only. DOM resolves collision policies.
// Choices and pickers import this owner without importing the popup factory.
export const positionProps = {
  position: { type: Boolean, default: true },
  side: { type: String as PropType<PositionSide>, default: 'bottom' },
  align: { type: String as PropType<PositionAlign>, default: 'center' },
  // Left unset so the position engine's default applies.
  sideOffset: { type: Number, default: undefined },
  collisionPadding: { type: [Number, Object] as PropType<PositionPadding>, default: 8 },
  collisionBoundary: { type: [String, Object] as PropType<PositionBoundary>, default: undefined },
  avoidCollisions: { type: Boolean, default: true },
  flip: { type: Boolean, default: undefined },
  shift: { type: Boolean, default: undefined },
  hideWhenDetached: { type: Boolean, default: false },
  strategy: { type: String as PropType<PositionStrategy>, default: 'absolute' },
  tracking: { type: String as PropType<PositionTracking>, default: 'events' },
} as const

/** The open state, placement and dismissal every popup opened from a control shares. */
export interface AnchoredPopupRootProps extends Omit<AnchoredPositionOptions, 'arrowPadding'> {
  readonly open?: boolean
  readonly defaultOpen?: boolean
  readonly position?: boolean
  /** Default true. */
  readonly closeOnEscape?: boolean
  /** Default true. */
  readonly closeOnInteractOutside?: boolean
  /** Default true. Tab out of the popup moves on in the order of the page. */
  readonly closeOnFocusLeave?: boolean
}

// The connection resolves placement defaults, so an unset prop stays unset.
// Built in a pure call, so pickers that only read `positionProps` do not carry it.
export const anchoredPopupProps = /* @__PURE__ */ (() => ({
  open: { type: Boolean, default: undefined },
  defaultOpen: { type: Boolean, default: false },
  position: { type: Boolean, default: undefined },
  side: { ...positionProps.side, default: undefined },
  align: { ...positionProps.align, default: undefined },
  sideOffset: positionProps.sideOffset,
  collisionPadding: { ...positionProps.collisionPadding, default: undefined },
  collisionBoundary: positionProps.collisionBoundary,
  avoidCollisions: { type: Boolean, default: undefined },
  flip: positionProps.flip,
  shift: positionProps.shift,
  strategy: { ...positionProps.strategy, default: undefined },
  tracking: { ...positionProps.tracking, default: undefined },
  whenAnchorHidden: { type: String as PropType<AnchorHiddenPolicy>, default: undefined },
  closeOnEscape: { type: Boolean, default: true },
  closeOnInteractOutside: { type: Boolean, default: true },
  closeOnFocusLeave: { type: Boolean, default: true },
} as const))()

export type ResolvedPositionProps = Readonly<ExtractPropTypes<typeof positionProps>>

type PositionInput = { readonly [K in keyof Omit<PositionOptions, 'arrowPadding'>]?: PositionOptions[K] | undefined }
  & { readonly position?: boolean | undefined }
const positionKeys = Object.keys(positionProps) as Array<keyof typeof positionProps>

/** Capture one connection/reconfiguration input; preserve omitted overrides. */
export function readPositionOptions(props: PositionInput): PositionOptions & { readonly position?: boolean } {
  const options: Record<string, unknown> = {}
  for (const key of positionKeys) {
    const value = props[key]
    if (value !== undefined) options[key] = value
  }
  return options
}

/** Allocate narrow getters once per component setup, never a deep watcher. */
export function positionSources(props: PositionInput): WatchSource[] {
  return positionKeys.map(key => () => props[key])
}
