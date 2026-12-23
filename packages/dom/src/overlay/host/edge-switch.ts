/**
 * Changes an overlay between the placement it was made with and a viewport edge, open or not. A change is one operation
 * on the host: the surface keeps its layer, its place in the document and its focus.
 */
import type { LayerPolicy } from '@sectile/core/layer-stack'
import { failResult, okResult, type Result } from '@sectile/core/result'
import { availableFocusTarget, focusElement } from '../focus.js'
import type { createSurfaceSwipe } from '../surface-swipe.js'
import type { SwipeSide, SwipeThresholds } from '../swipe-gesture.js'
import type { OverlayPlacementSource, OverlayPlacementSwitch, OverlaySwitchHost, PlacementErrorCode, PlacementOptions } from './capability.contracts.js'
import { createEdgePlacement } from './edge-placement.js'
import { firstFocusable } from './focusable.js'
import { createModality } from './modality.js'

/** The gesture and its settings, which arrive only with a value that swipes. */
export interface EdgeSwipeSource {
  resolve(): Result<SwipeThresholds>
  readonly create: typeof createSurfaceSwipe
}

export interface EdgePlacementSource extends OverlayPlacementSource {
  readonly side: SwipeSide
  readonly swipe: EdgeSwipeSource | undefined
}

/** One accepted request. */
interface EdgePresentation {
  readonly side: SwipeSide
  readonly swipe: { readonly create: EdgeSwipeSource['create']; readonly thresholds: SwipeThresholds } | undefined
  readonly modal: boolean
  readonly backdrop: HTMLElement | undefined
  readonly handle: HTMLElement | undefined
}

const sides: readonly unknown[] = ['top', 'right', 'bottom', 'left']

export function createEdgeSwitch(host: OverlaySwitchHost): OverlayPlacementSwitch { return new EdgeSwitch(host) }

class EdgeSwitch implements OverlayPlacementSwitch {
  readonly #host: OverlaySwitchHost
  readonly #base: Pick<OverlaySwitchHost, 'placement' | 'backdrop'>
  /** The family has no modality of its own, so it comes and goes with the edge placement. */
  readonly #lendsModality: boolean
  #current: EdgePresentation | null = null
  #waiting: { readonly next: EdgePresentation | null } | undefined
  #open: boolean
  #wantsFocus = false
  /** Focus was inside at the last change. */
  #heldFocus = false
  #ownsTabStop = false

  public constructor(host: OverlaySwitchHost) {
    this.#host = host
    this.#base = { placement: host.placement, backdrop: host.backdrop }
    this.#lendsModality = host.capabilities.modality === undefined
    this.#open = host.readOpen()
  }

  public get waiting(): boolean { return this.#waiting !== undefined }

  public request(source: OverlayPlacementSource | null, options: PlacementOptions): Result<void, PlacementErrorCode> {
    let next: EdgePresentation | null = null
    if (source !== null) {
      const resolved = resolvePresentation(source as EdgePlacementSource, options)
      if (!resolved.ok) return resolved
      next = resolved.value
    }
    this.#waiting = undefined
    if (this.#exiting()) {
      if (!samePresentation(next, this.#current)) this.#waiting = { next }
      return okResult<void, PlacementErrorCode>(undefined)
    }
    return this.#apply(next)
  }

  public settle(): void {
    const waiting = this.#waiting
    if (waiting === undefined || this.#exiting()) return
    this.#waiting = undefined
    // One that can no longer be applied is dropped: nobody is left to read its failure.
    this.#apply(waiting.next)
  }

  #exiting(): boolean {
    const { layers, layerID } = this.#host
    return layers.getOrder(layerID) === null && layers.getGeneration(layerID) !== undefined
  }

  #apply(next: EdgePresentation | null): Result<void, PlacementErrorCode> {
    const host = this.#host, base = this.#base
    if (samePresentation(next, this.#current)) {
      this.#recoverFocus()
      return okResult<void, PlacementErrorCode>(undefined)
    }
    const active = host.getActive(), open = active && host.readOpen() && host.layers.getOrder(host.layerID) !== null
    if (next === null && open && base.placement.available?.() === false) {
      return failResult('transition-rejection', 'dom.placement-anchor-missing', 'The overlay has no anchor to return to.')
    }
    const previous = { placement: host.placement, backdrop: host.backdrop, modal: host.presentedModal }
    const wasModal = host.behavior().modal
    const { capabilities, surface } = host
    // Painting a backdrop below a surface in the top layer shows that surface again, which resets what it scrolled.
    const backdrop = next?.backdrop ?? base.backdrop
    const held = open && backdrop !== previous.backdrop ? capabilities.moveFocus?.capture(surface, host.revision()) : undefined
    const painted = host.setBackdrop(backdrop)
    if (!painted.ok) return painted
    host.presentedModal = next?.modal
    const configured = host.configure({ ...host.policy, mode: host.behavior().modal ? 'modal' : 'non-modal', hidden: false } as LayerPolicy)
    if (!configured.ok) {
      host.presentedModal = previous.modal
      host.setBackdrop(previous.backdrop)
      capabilities.moveFocus?.restore(surface, held, host.revision())
      return configured
    }
    this.#current = next
    this.#heldFocus = open && this.#holdsFocus()
    // A backdrop or handle that registers before the surface shows leaves the request waiting.
    this.#wantsFocus &&= host.behavior().modal
    try { if (active) previous.placement.disconnect?.() }
    finally {
      host.placement = next === null ? base.placement : this.#place(next)
      host.paint()
      if (surface.hasAttribute('aria-modal')) surface.setAttribute('aria-modal', String(host.behavior().modal))
      if (this.#lendsModality && next !== null && host.capabilities.modality === undefined) {
        host.capabilities = { ...capabilities, modality: createModality(host.modalityContext()) }
        if (active) host.capabilities.modality?.bind()
      }
      if (active) {
        host.connectPlacement(open)
        if (open) {
          capabilities.moveFocus?.restore(surface, held, host.revision())
          // Before the page is isolated, which would leave the focused element out.
          if (host.behavior().modal && !wasModal) this.#wantsFocus = true
          this.#focusInside()
          host.capabilities.modality?.enter()
        }
      }
      if (this.#lendsModality && next === null) this.#returnModality()
      if (active) {
        host.syncOutside()
        host.follow()
        host.layers.moveDescendants(host.layerID)
      }
    }
    return okResult<void, PlacementErrorCode>(undefined)
  }

  #place({ side, swipe, handle }: EdgePresentation) {
    const host = this.#host, { surface, backdrop } = host
    const painted = backdrop === undefined ? [surface] : [surface, backdrop]
    const open = (): boolean => host.readOpen()
    return createEdgePlacement({
      side: () => side, open, painted, swipeEnabled: true,
      swipe: swipe?.create({
        surface, handle, painted, open, side: () => side, thresholds: () => swipe.thresholds,
        swipeable: () => host.getActive() && host.readOpen(),
        dismiss: (event) => host.requestClose('swipe', event),
      }),
    })
  }

  #returnModality(): void {
    const host = this.#host, { modality, ...rest } = host.capabilities
    if (modality === undefined) return
    host.capabilities = rest
    modality.unbind()
    modality.dispose()
  }

  public present(open: boolean): void {
    if (!open) this.#wantsFocus = false
    else if (!this.#open) this.#wantsFocus = this.#current?.modal === true
    this.#open = open
    if (open) this.#focusInside()
  }

  /** The focused part may have gone with the placement it belonged to, such as the close control of a sheet. */
  #recoverFocus(): void {
    const { activeElement, body } = this.#host.surface.ownerDocument
    if (!this.#heldFocus || !this.#host.readOpen() || (activeElement !== null && activeElement !== body)) return
    this.#wantsFocus = true
    this.#focusInside()
  }

  /** Once per request: a renderer may show the surface only later. */
  #focusInside(): void {
    const host = this.#host, { surface } = host
    if (!this.#wantsFocus || surface.hidden) return
    if (this.#holdsFocus()) { this.#wantsFocus = false; return }
    const wanted = host.focusTarget()
    const target = (wanted !== undefined && availableFocusTarget(wanted) ? wanted : firstFocusable(surface)) ?? surface
    focusElement(target)
    if (target === surface && !this.#holdsFocus() && !surface.hasAttribute('tabindex')) {
      this.#ownsTabStop = true
      surface.setAttribute('tabindex', '-1')
      focusElement(surface)
    }
    if (this.#holdsFocus()) this.#wantsFocus = false
  }

  #holdsFocus(): boolean {
    const { surface, layers, layerID } = this.#host
    const inside: readonly Node[] = [surface, ...layers.getDescendantElements(layerID)]
    let focused = surface.ownerDocument?.activeElement
    while (focused?.shadowRoot?.activeElement) focused = focused.shadowRoot.activeElement
    for (let node: Node | null | undefined = focused; node != null; node = node.parentNode ?? (node as ShadowRoot).host) {
      if (inside.includes(node)) return true
    }
    return false
  }

  public dispose(): void {
    this.#waiting = undefined
    if (this.#ownsTabStop && this.#host.surface.getAttribute('tabindex') === '-1') this.#host.surface.removeAttribute('tabindex')
    this.#ownsTabStop = false
  }
}

function resolvePresentation({ side, swipe }: EdgePlacementSource, { modal = true, backdrop, handle }: PlacementOptions): Result<EdgePresentation, PlacementErrorCode> {
  if (!sides.includes(side) || typeof modal !== 'boolean') {
    return failResult('construction', 'dom.placement-invalid', 'An edge placement takes a side of the viewport and a boolean `modal`.')
  }
  const thresholds = swipe?.resolve()
  if (thresholds !== undefined && !thresholds.ok) return thresholds
  return okResult({ side, modal, backdrop, handle, swipe: thresholds === undefined ? undefined : { create: swipe!.create, thresholds: thresholds.value } })
}

function samePresentation(next: EdgePresentation | null, current: EdgePresentation | null): boolean {
  if (next === null || current === null) return next === current
  const before = current.swipe?.thresholds, after = next.swipe?.thresholds
  return next.side === current.side && next.modal === current.modal && next.backdrop === current.backdrop && next.handle === current.handle
    && before?.distance === after?.distance && before?.velocity === after?.velocity
}
