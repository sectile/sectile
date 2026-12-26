/**
 * What the overlay host and its families agree on. The host imports only this module; each capability implements
 * one contract in its own module, and a family passes the ones it needs as values.
 */
import type { CoreErrorCode } from '@sectile/core'
import type { LayerPolicy } from '@sectile/core/layer-stack'
import type { Result } from '@sectile/core/result'
import type { AnchorElement } from '../../internal/anchor-element.js'
import type { DOMLayerDismissReason, DOMLayerManager } from '../layer/manager.js'
import type { ModalEffects } from '../modal/effects.js'
import type { SurfaceMoveFocus } from '../surface-move.js'

export type OverlayPlacement = 'free' | 'edge' | 'anchored'

/** Why a host asks its family to close. */
export type OverlayCloseRequest = DOMLayerDismissReason | 'anchor-hidden' | 'swipe'

// The placement types without a public name keep their notes in line comments, which stay out of the published
// declarations.

// Geometry, gesture and observer resources of one placement. The host calls the hooks and a strategy owns what it
// acquires in them; none of them is needed by a placement that only styles select on.
export interface OverlayPlacementStrategy {
  readonly placement: OverlayPlacement
  // Validates options before the host admits anything.
  prepare?(): Result<void>
  // False when there is nothing to place the surface against, so that an open surface cannot change to it.
  available?(): boolean
  // Acquires resources for a presented surface.
  connect?(host: OverlayPlacementHost): void
  // Reconciles geometry of an open surface, before its opening focus moves.
  update?(): void
  // Follows an explicit refresh, a completed portal move and a finished exit, open or not.
  reconcile?(): void
  // Stops following the surface but keeps where it is, for an exit that outlasts its layer. `disconnect` ends it.
  retain?(): void
  // Releases everything `connect` acquired.
  disconnect?(): void
}

// What a placement may ask of the overlay that holds it.
export interface OverlayPlacementHost {
  readonly surface: HTMLElement
  readonly layers: DOMLayerManager
  readonly layerID: string
  // The surface is on screen already, and concealing it until it is placed would take its focus away.
  readonly shown: boolean
  // A hidden layer keeps its place but takes no dismissal or interaction.
  setHidden(hidden: boolean): void
  requestClose(reason: 'anchor-hidden'): void
  // The surface has its place and is no longer concealed for want of one.
  positioned(): void
}

export type PlacementErrorCode = CoreErrorCode | 'dom.layer-inactive' | 'dom.placement-invalid' | 'dom.placement-anchor-missing' | 'dom.placement-unsupported'

/** How the overlay is presented while it has a placement other than the one it was made with. */
export interface PlacementOptions {
  /** Whether the overlay is modal in this placement. Default true. */
  readonly modal?: boolean | undefined
  /** Painted below the surface in this placement. Default is the one the overlay was made with, if any. */
  readonly backdrop?: HTMLElement | undefined
  /** A press on it swipes even where the surface would scroll or select. */
  readonly handle?: HTMLElement | undefined
}

declare const opaque: unique symbol

/** Made by `edgePlacement`. */
export interface EdgePlacement { readonly [opaque]: 'edge' }

/** A connection whose overlay can change its placement, open or not. */
export interface PlacementSwitchable {
  /**
   * Presents the overlay at a viewport edge, or as it was made when `null`. An open overlay stays open and keeps its
   * focus, selection and scroll offset. A refused change keeps the current placement, and one that arrives while the
   * overlay is leaving waits for the next opening.
   */
  syncPlacement(placement: EdgePlacement | null, options?: PlacementOptions): Result<void, PlacementErrorCode>
}

// What a public placement value holds. It brings the code of the change with it, so an overlay that is never given one
// carries none.
export interface OverlayPlacementSource {
  createSwitch(host: OverlaySwitchHost): OverlayPlacementSwitch
}

// Changes the placement of one connected overlay.
export interface OverlayPlacementSwitch {
  // Null returns to the placement the overlay was made with.
  request(source: OverlayPlacementSource | null, options: PlacementOptions): Result<void, PlacementErrorCode>
  // A change was requested during an exit, which finishes in the placement it started with.
  readonly waiting: boolean
  // Applies the waiting change once that exit is over.
  settle(): void
  // Follows the settled open state: an overlay that opened as a modal sheet takes focus.
  present(open: boolean): void
  dispose(): void
}

// What a placement change reads and replaces in the host.
export interface OverlaySwitchHost {
  readonly surface: HTMLElement
  readonly layers: DOMLayerManager
  readonly layerID: string
  readonly policy: LayerPolicy
  capabilities: OverlayCapabilities
  placement: OverlayPlacementStrategy
  readonly backdrop: HTMLElement | undefined
  // Modality of the current placement; undefined leaves it to the family.
  presentedModal: boolean | undefined
  readOpen(): boolean
  revision(): number
  getActive(): boolean
  // Modality with the current placement taken into account.
  behavior(): OverlayModalBehavior
  // Where the family puts focus when it has to be inside.
  focusTarget(): HTMLElement | undefined
  requestClose(reason: OverlayCloseRequest, input: Event | undefined): boolean
  configure(policy: LayerPolicy): Result<void>
  setBackdrop(backdrop: HTMLElement | undefined): Result<void>
  // Writes the placement and paint order on the surface and its backdrop.
  paint(): void
  connectPlacement(shown: boolean): void
  syncOutside(): void
  modalityContext(): OverlayModalityContext
  // The surface or its opener moved: reconciles its geometry and everything placed inside it.
  follow(): void
}

export interface OverlayModalBehavior {
  readonly modal: boolean
  readonly trapFocus: boolean
  readonly interactOutsideExclusions?: readonly HTMLElement[] | undefined
}

export interface OverlayModalityContext {
  readonly surface: HTMLElement
  readonly layers: DOMLayerManager
  readonly layerID: string
  readonly behavior: () => OverlayModalBehavior
  /** The registered backdrop, which stays interactive beside the surface. */
  readonly backdrop: () => HTMLElement | undefined
  /** Open and presented; isolation exists only then. */
  readonly engaged: () => boolean
  readonly open: () => boolean
}

/** Page isolation, scroll lock, the focus trap with its guards and the outside focus guard. */
export interface OverlayModality {
  bind(): void
  unbind(): void
  /** Reconciles guards and isolation of an engaged surface with the current behavior. */
  enter(): void
  update(previous: OverlayModalBehavior): void
  /** Detaches the trap. The caller releases the returned isolation before returning focus. */
  leave(): ModalEffects | undefined
  /** Releases isolation and the trap without returning focus. */
  dispose(): void
  observesOutsidePointer(): boolean
  guardOutsidePointer(event: PointerEvent): void
}

export type CreateOverlayModality = (context: OverlayModalityContext) => OverlayModality

export interface OverlayOpeningFocus {
  /** Focuses the opening target once per opening. */
  apply(): void
  /** Focuses a surface that was still concealed when it opened, now that its first placement has shown it. */
  positioned(): void
  /** A closed surface takes focus again when it next opens. */
  reset(): void
  /** The current opening is not a new focus request. */
  skip(): void
}

export interface OverlayOpeningFocusContext {
  readonly surface: HTMLElement
  readonly behavior: () => { readonly autoFocus: boolean; readonly initialFocus?: HTMLElement | undefined }
  /** A pointer-resting opening neither takes nor returns focus. */
  readonly hoverOpened: () => boolean
}

export type CreateOverlayOpeningFocus = (context: OverlayOpeningFocusContext) => OverlayOpeningFocus

/** Returns focus after one overlay closed. */
export type OverlayFocusReturn = () => void

export interface OverlayFocusReturnContext {
  readonly surface: HTMLElement
  readonly trigger: AnchorElement | undefined
  /** Read at each close, because behavior options change while connected. */
  readonly behavior: () => { readonly restoreFocus: boolean; readonly restoreFocusTarget?: AnchorElement | null | undefined }
}

export type CreateOverlayFocusReturn = (context: OverlayFocusReturnContext) => OverlayFocusReturn

/** Focus held across a portal move. */
export interface OverlayMoveFocus {
  capture(surface: HTMLElement, revision: number): SurfaceMoveFocus | undefined
  restore(surface: HTMLElement, held: SurfaceMoveFocus | undefined, revision: number): void
}

/** What focus leaving and moving on read about one overlay. */
export interface OverlayFocusContext {
  readonly surface: HTMLElement
  readonly trigger: AnchorElement | undefined
  /** The positioning reference, when it can differ from the trigger. */
  readonly anchor?: (() => AnchorElement | undefined) | undefined
  readonly layers: DOMLayerManager
  readonly layerID: string
  readonly behavior: () => OverlayModalBehavior
}

/** Watches focus leaving the overlay while its policy closes on that. */
export interface OverlayFocusLeave {
  sync(enabled: boolean): void
}

export type CreateOverlayFocusLeave = (context: OverlayFocusContext) => OverlayFocusLeave

/** Tab and Shift+Tab out of a non-modal surface. */
export interface OverlayTabExit {
  bind(): void
  unbind(): void
}

export type CreateOverlayTabExit = (context: OverlayFocusContext) => OverlayTabExit

/** Capabilities a family passes in; a family without one carries none of its code. */
export interface OverlayCapabilityFactories {
  readonly modality?: CreateOverlayModality
  readonly openingFocus?: CreateOverlayOpeningFocus
  readonly focusReturn?: CreateOverlayFocusReturn
  readonly moveFocus?: OverlayMoveFocus
  readonly focusLeave?: CreateOverlayFocusLeave
  readonly tabExit?: CreateOverlayTabExit
}

/** The capabilities of one connected overlay. */
export interface OverlayCapabilities {
  readonly modality?: OverlayModality | undefined
  readonly openingFocus?: OverlayOpeningFocus | undefined
  readonly focusReturn?: OverlayFocusReturn | undefined
  readonly moveFocus?: OverlayMoveFocus | undefined
  readonly focusLeave?: OverlayFocusLeave | undefined
  readonly tabExit?: OverlayTabExit | undefined
}
