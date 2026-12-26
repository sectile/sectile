import { attemptAll } from '@sectile/core/adapter-runtime'
import { SectileResultError, failResult, okResult, type Result } from '@sectile/core/result'
import type { LayerPolicy } from '@sectile/core/layer-stack'
import {
  createDOMLayerID,
  getDOMLayerManager,
  type DOMLayerManager,
  type DOMLayerPresentationListener,
  type DOMLayerPresentationSubscription,
  type DOMLayerRegistration,
  type DOMLayerReparentErrorCode,
  type LayerHostConnection,
  type LayerHostTransferErrorCode,
  type LayerReservation,
} from '../layer/manager.js'
import { createHiddenBinding, type HiddenBinding } from '../../interaction/visibility.js'
import { acquireIsolation, type IsolationLease } from '../modal/isolation.js'
import { isEventInside } from '../../interact-outside.js'
import type { AnchorElement } from '../../internal/anchor-element.js'
import type {
  EdgePlacement, OverlayCapabilities, OverlayCloseRequest, OverlayModalBehavior, OverlayModalityContext, OverlayPlacementSource,
  OverlayPlacementStrategy, OverlayPlacementSwitch, OverlaySwitchHost, PlacementErrorCode, PlacementOptions, PlacementSwitchable,
} from './capability.contracts.js'
import type { SurfaceMoveFocus } from '../surface-move.js'

export interface OverlayHostOptions {
  readonly surface: HTMLElement
  /** The opener decides the logical parent; the surface stands in without one. */
  readonly trigger: AnchorElement | undefined
  readonly backdrop: HTMLElement | undefined
  readonly placement: OverlayPlacementStrategy
  readonly policy: LayerPolicy
  readonly retainExit: boolean
  readonly manageVisibility: boolean
  readonly layerHost: LayerHostConnection | undefined
  readonly reservation: LayerReservation | undefined
}

type Registration = { -readonly [Key in keyof DOMLayerRegistration]: DOMLayerRegistration[Key] } & { layer: { -readonly [Key in keyof DOMLayerRegistration['layer']]: DOMLayerRegistration['layer'][Key] } }

/**
 * The host core of one overlay. The family that extends it owns the open state: the host reads it through
 * `readOpen` and only asks for changes. Admission may run before `attach`.
 */
export abstract class OverlayHost implements OverlaySwitchHost, PlacementSwitchable {
  public readonly layers: DOMLayerManager
  public readonly layerID: string = createDOMLayerID()
  public readonly surface: HTMLElement
  public capabilities: OverlayCapabilities = {}
  public placement: OverlayPlacementStrategy
  public presentedModal: boolean | undefined
  /** Made by the first placement value that is given. */
  #switch: OverlayPlacementSwitch | undefined
  readonly #options: OverlayHostOptions
  readonly #registration: Registration
  #visibility: HiddenBinding | undefined
  #isolation: IsolationLease | undefined
  #admission: (() => Result<void>) | undefined
  #stopPresentation: (() => void) | undefined
  #stopOrder: (() => void) | undefined
  #held: SurfaceMoveFocus | undefined
  #publishedRevision = -1
  #suspended = false
  /** Suspended by a closed ancestor, until the family closes too. */
  #quarantined = false
  #disconnected = false
  #closingFromLayer = false

  public constructor(options: OverlayHostOptions) {
    this.#options = options
    this.surface = options.surface
    this.placement = options.placement
    this.layers = getDOMLayerManager(options.surface)
    this.#registration = {
      id: this.layerID, surface: options.surface, owner: options.trigger ?? options.surface,
      layer: { id: this.layerID, ...options.policy },
      requestDismiss: (reason, input) => reason === 'escape' || reason === 'interact-outside' || reason === 'focus-leave' ? this.requestClose(reason, input) : false,
      retainExit: options.retainExit,
      ...(options.layerHost === undefined ? {} : { layerHost: options.layerHost }),
      ...(options.reservation === undefined ? {} : { reservation: options.reservation }),
      ...(options.backdrop === undefined ? {} : { backdrop: options.backdrop }),
      close: () => {
        this.#closingFromLayer = true
        try { this.ancestorClosed() }
        finally { this.#closingFromLayer = false }
      },
      suspend: () => { this.#retire() },
      moved: () => { this.follow() },
    }
  }

  public abstract readOpen(): boolean
  public abstract revision(): number
  public abstract behavior(): OverlayModalBehavior
  public abstract focusTarget(): HTMLElement | undefined
  /** Ask to close for an input; true when the family took the request, which includes refusing it. */
  public abstract requestClose(reason: OverlayCloseRequest, input: Event | undefined): boolean
  /** A closed ancestor retired this layer. */
  protected abstract ancestorClosed(): void
  /** Outside presses on these count as inside. */
  protected abstract exclusions(): readonly HTMLElement[] | undefined
  /** Projects an open state before effects run; true when a close may return focus. */
  protected abstract transition(open: boolean, previous: boolean | undefined): boolean
  /** Writes family state that depends on the settled open state. */
  protected abstract project(open: boolean): void
  protected abstract bindFamily(): void
  protected abstract unbindFamily(): void
  protected abstract suspended(): void
  protected abstract resumed(): void
  /** Gives back what the family took for its whole life. Runs once. */
  protected released(): void {}

  get #dormant(): boolean { return this.#suspended || this.#disconnected }

  /** Checks capacity for an opening before the family accepts the state that needs it. */
  protected admit(open: boolean): Result<void> {
    this.#admission = undefined
    if (this.#dormant || this.#closingFromLayer || !open || this.layers.getOrder(this.layerID) !== null) return okResult(undefined)
    const prepared = this.layers.prepare(this.#registration)
    if (!prepared.ok) return prepared
    this.#admission = prepared.value
    return okResult(undefined)
  }

  protected clearAdmission(): void { this.#admission = undefined }

  #register(): void {
    // An opening that ends an exit takes the placement that waited for it, which changes what was admitted.
    if (this.#switch?.waiting === true) {
      this.layers.completeExit(this.layerID, this.layers.getGeneration(this.layerID)!)
      this.#switch.settle()
      this.#admission = undefined
    }
    const prepared = this.#admission === undefined ? this.layers.prepare(this.#registration) : { ok: true as const, value: this.#admission }
    this.#admission = undefined
    const committed = prepared.ok ? prepared.value() : prepared
    if (!committed.ok) throw new SectileResultError(committed.error)
    delete this.#registration.reservation
  }

  /** Connects a constructed family. Initial admission is consumed before the first externally observable DOM write. */
  protected attach(capabilities: OverlayCapabilities): void {
    const { surface, manageVisibility } = this.#options
    this.capabilities = capabilities
    this.#visibility = manageVisibility ? createHiddenBinding(surface) : undefined
    this.#isolation = acquireIsolation(surface)
    this.#stopOrder = this.layers.observeOrder(this.layerID, (order) => { this.#publishOrder(order) })
    // Custom-element attribute callbacks may synchronously open another layer.
    if (this.readOpen()) this.#register()
    this.paint()
  }

  public get backdrop(): HTMLElement | undefined { return this.#registration.backdrop }

  #painted(): readonly HTMLElement[] {
    const { surface, backdrop } = this
    return backdrop === undefined ? [surface] : [backdrop, surface]
  }

  public paint(): void {
    for (const element of this.#painted()) element.setAttribute('data-placement', this.placement.placement)
    this.#publishOrder(this.layers.getOrder(this.layerID))
  }

  #publishOrder(order: number | null): void {
    for (const element of this.#painted()) {
      if (order === null) element.style?.removeProperty?.('--sectile-layer-order')
      else element.style?.setProperty?.('--sectile-layer-order', String(order))
    }
  }

  public setBackdrop(next: HTMLElement | undefined): Result<void> {
    const previous = this.backdrop
    if (next === previous) return okResult(undefined)
    return this.layers.setBackdrop(this.layerID, next, () => {
      if (next === undefined) delete this.#registration.backdrop
      else this.#registration.backdrop = next
      previous?.removeAttribute('data-placement')
      previous?.style?.removeProperty?.('--sectile-layer-order')
    })
  }

  protected bind(): void {
    if (this.#dormant) return
    const { surface, trigger } = this.#options
    surface.addEventListener('keydown', this.#keydown)
    trigger?.addEventListener('keydown', this.#keydown)
    this.capabilities.modality?.bind()
    this.capabilities.tabExit?.bind()
    this.connectPlacement(false)
    this.bindFamily()
    this.syncOutside()
  }

  public connectPlacement(shown: boolean): void {
    this.placement.connect?.({
      surface: this.surface, layers: this.layers, layerID: this.layerID, shown,
      setHidden: (hidden) => { this.#setLayerHidden(hidden) },
      requestClose: (reason) => { this.requestClose(reason, undefined) },
      positioned: () => { if (!this.#dormant && this.readOpen()) this.capabilities.openingFocus?.positioned() },
    })
  }

  #unbind(retain = false): void {
    const { surface, trigger } = this.#options
    surface.removeEventListener('keydown', this.#keydown)
    trigger?.removeEventListener('keydown', this.#keydown)
    this.capabilities.modality?.unbind()
    this.capabilities.tabExit?.unbind()
    this.unbindFamily()
    this.layers.setOutsidePointerObserver(this.#pointerDown, false)
    this.capabilities.focusLeave?.sync(false)
    if (retain) this.placement.retain?.()
    else this.placement.disconnect?.()
  }

  public modalityContext(): OverlayModalityContext {
    return {
      surface: this.surface, layers: this.layers, layerID: this.layerID,
      behavior: () => this.behavior(), backdrop: () => this.backdrop, open: () => this.readOpen(),
      engaged: () => !this.#dormant && this.readOpen(),
    }
  }

  public syncPlacement(placement: EdgePlacement | null, options: PlacementOptions = {}): Result<void, PlacementErrorCode> {
    this.layers.assertWritable()
    if (this.#disconnected) return failResult('transition-rejection', 'dom.layer-inactive', 'The overlay is disconnected.')
    if (placement === null) return this.#switch?.request(null, options) ?? okResult(undefined)
    const source = placement as unknown as OverlayPlacementSource | undefined
    if (typeof source?.createSwitch !== 'function') return failResult('construction', 'dom.placement-invalid', 'A placement comes from `edgePlacement` or is null.')
    return (this.#switch ??= source.createSwitch(this)).request(source, options)
  }

  public follow(): void { this.placement.reconcile?.() }

  /** Lets a placement that holds focus inside take it, once the surface can. */
  protected present(): void { this.#switch?.present(this.readOpen()) }

  readonly #keydown = (event: KeyboardEvent): void => {
    if (event.key === 'Escape' && !event.defaultPrevented && !event.isComposing && !this.layers.hasEscapeInput(event)) {
      this.layers.dismiss(this.layerID, 'escape', event)
    }
  }

  readonly #pointerDown = (event: PointerEvent): void => {
    const { surface, trigger } = this.#options
    if (!this.readOpen()) return
    if (isEventInside(event, surface) || (trigger !== undefined && isEventInside(event, trigger))) return
    if (this.exclusions()?.some((element) => isEventInside(event, element)) === true) return
    this.capabilities.modality?.guardOutsidePointer(event)
    if (this.#registration.layer.dismissOnInteractOutside) this.layers.dismiss(this.layerID, 'interact-outside', event)
  }

  public syncOutside(): void {
    const observes = this.#registration.layer.dismissOnInteractOutside === true || this.capabilities.modality?.observesOutsidePointer() === true
    this.layers.setOutsidePointerObserver(this.#pointerDown, !this.#dormant && observes)
    this.capabilities.focusLeave?.sync(!this.#dormant && this.#registration.layer.dismissOnFocusLeave === true)
  }

  /** Projects the accepted open state; `previous` is omitted when external DOM is reconciled again. */
  protected reconcile(previous: boolean | undefined, preserveFocus = false): void {
    if (this.#dormant) {
      if (this.#quarantined && !this.readOpen()) this.resume(); else this.#visibility?.setHidden(true)
      return
    }
    const revision = this.revision()
    // A committed change is projected before callbacks; its outer drain must
    // not repeat focus effects. Explicit refresh still reconciles external DOM.
    if (previous !== undefined && this.#publishedRevision === revision) return
    this.#publishedRevision = revision
    const open = this.readOpen()
    const returns = this.transition(open, previous)
    if (open) this.#isolation!.set(false)
    try {
      if (open && previous !== true) {
        if (this.layers.getOrder(this.layerID) === null) this.#register()
        this.capabilities.modality?.enter()
      } else if (!open && previous === true) this.#close(returns)
    } finally {
      if (this.#publishedRevision === revision && !this.#disconnected) this.#settle(open, preserveFocus)
    }
  }

  #close(returns: boolean): void {
    try { this.layers.close(this.layerID) }
    finally {
      const effects = this.capabilities.modality?.leave()
      const retire = (): void => {
        if (this.readOpen() || this.#disconnected) return
        if (returns) this.capabilities.focusReturn?.()
        if (this.readOpen() || this.#disconnected) return
        this.#isolation!.set(true)
      }
      if (effects !== undefined) effects.release(retire)
      else retire()
    }
  }

  #settle(open: boolean, preserveFocus: boolean): void {
    this.#visibility?.setHidden(!open)
    if (!open) this.#isolation!.set(!this.#options.surface.hidden)
    this.project(open)
    this.placement.update?.()
    if (!open) {
      this.capabilities.openingFocus?.reset()
      this.#held = undefined
    } else if (!preserveFocus) this.capabilities.openingFocus?.apply()
    if (!preserveFocus) this.present()
  }

  public getActive(): boolean { return !this.#dormant }
  public getLayerOrder(): number | null { return this.layers.getOrder(this.layerID) }

  public subscribeLayerPresentation(listener: DOMLayerPresentationListener): DOMLayerPresentationSubscription {
    const result = this.layers.subscribePresentation(this.layerID, listener)
    if (result.ok) this.#stopPresentation = result.value
    return result
  }

  public completeLayerExit(generation: number): Result<void> {
    this.layers.assertWritable()
    try {
      const result = this.layers.completeExit(this.layerID, generation)
      if (result.ok && !this.readOpen() && this.#options.surface.hidden) this.#isolation!.set(false)
      return result
    } finally {
      // A finished exit leaves a placement free to release what it kept for it.
      if (this.#suspended) this.placement.disconnect?.()
      else if (!this.readOpen() && this.#options.surface.hidden) this.placement.reconcile?.()
      this.#switch?.settle()
    }
  }

  public syncLayerParent(parent: HTMLElement | null): Result<void, DOMLayerReparentErrorCode> { return this.layers.reparent(this.layerID, parent) }

  public syncLayerHost(host: LayerHostConnection | undefined): Result<void, LayerHostTransferErrorCode> {
    return this.layers.transferHost(this.layerID, host, () => {
      if (host === undefined) delete this.#registration.layerHost
      else this.#registration.layerHost = host
    })
  }

  public get policy(): LayerPolicy { return this.#registration.layer as LayerPolicy }

  public configure(next: LayerPolicy): Result<void> {
    this.layers.assertWritable()
    const layer = this.#registration.layer
    // Hiding belongs to the placement; a family policy says nothing about it.
    const hidden = next.hidden ?? layer.hidden === true
    if (layer.mode === next.mode && layer.dismissOnEscape === next.dismissOnEscape && layer.dismissOnInteractOutside === next.dismissOnInteractOutside
      && layer.dismissOnFocusLeave === next.dismissOnFocusLeave && (layer.hidden === true) === hidden) return okResult(undefined)
    const policy = { ...next, hidden }
    return this.layers.configure(this.layerID, policy, () => { Object.assign(layer, policy) })
  }

  #setLayerHidden(hidden: boolean): void {
    const result = this.configure({ ...this.policy, hidden })
    if (!result.ok) throw new SectileResultError(result.error)
  }

  /**
   * Retires a layer whose ancestor closed while its model stays open. It gives up input, focus and its place at once,
   * and a retained surface keeps only what its own exit needs until `completeLayerExit` ends that. Once the model closes
   * too, the next opening is like any other. An explicit `suspend` holds until `resume`.
   */
  public quarantine(): void {
    if (this.#dormant) return
    if (this.layers.getGeneration(this.layerID) === undefined) this.suspend()
    else this.#retire(true)
    this.#quarantined = true
  }

  public suspend(): void {
    this.layers.assertWritable()
    this.#quarantined = false
    if (this.#dormant) return
    drain([
      () => {
        const result = this.layers.suspend(this.layerID)
        if (!result.ok) throw new SectileResultError(result.error)
      },
      // Publication callbacks may throw after retirement; native teardown still drains.
      () => { if (this.layers.getOrder(this.layerID) === null) this.#retire() },
    ])
  }

  #retire(exits = false): void {
    if (this.#dormant) return
    this.#held = undefined
    this.#suspended = true
    if (!exits) { this.#stopPresentation?.(); this.#stopPresentation = undefined }
    drain([
      () => this.#unbind(exits),
      () => this.capabilities.modality?.dispose(),
      () => this.#isolation!.set(true),
      () => this.#visibility?.setHidden(true),
      () => this.suspended(),
    ])
  }

  public resume(): void {
    this.layers.assertWritable()
    if (this.#disconnected || !this.#suspended) return
    this.#quarantined = false
    try {
      const open = this.readOpen()
      if (open) this.#register()
      this.#suspended = false
      if (open) this.capabilities.openingFocus?.skip()
      this.bind()
      this.reconcile(undefined)
      this.resumed()
    } catch (error) {
      // Admission may commit before an observer throws. Return any admitted
      // generation and partially rebound native work without closing the model.
      if (!this.#suspended || this.layers.getOrder(this.layerID) !== null) {
        this.#suspended = false
        try { this.suspend() } catch { /* Preserve the initiating resume failure. */ }
      }
      throw error
    }
  }

  public prepareMove(): void {
    this.layers.assertWritable()
    this.#held = undefined
    if (this.#dormant || !this.readOpen()) return
    this.#held = this.capabilities.moveFocus?.capture(this.#options.surface, this.revision())
  }

  public completeMove(restoreFocus = true): void {
    this.layers.assertWritable()
    const held = this.#held; this.#held = undefined
    // The move removed the surface from the document, which hid its top-layer popover.
    if (!this.#dormant) this.layers.repaintTopLayer()
    if (!restoreFocus || this.#dormant || !this.readOpen()) return
    if (held && held.scope !== this.#options.surface.getRootNode()) return
    this.reconcile(undefined, true)
    if (this.#dormant || !this.readOpen()) return
    this.capabilities.moveFocus?.restore(this.#options.surface, held, this.revision())
  }

  public disconnect(): void {
    this.layers.assertWritable()
    if (this.#disconnected) return
    this.#disconnected = true
    this.#held = undefined
    this.#admission = undefined
    if (this.#options.reservation !== undefined) this.layers.releaseReservation(this.#options.reservation)
    this.#stopPresentation?.()
    this.#stopPresentation = undefined
    drain([
      () => { if (this.readOpen()) this.layers.close(this.layerID) },
      () => {
        const generation = this.layers.getGeneration(this.layerID)
        if (generation !== undefined) this.layers.completeExit(this.layerID, generation)
      },
      () => this.#unbind(),
      () => this.capabilities.modality?.dispose(),
      () => this.#switch?.dispose(),
      () => this.#visibility?.disconnect(),
      () => this.#isolation!.release(),
      () => this.#stopOrder?.(),
      () => { for (const element of this.#painted()) element.removeAttribute?.('data-placement') },
      () => this.released(),
    ])
  }
}

/** Runs every release step, also after one that failed. */
function drain(steps: readonly (() => void)[]): void {
  attemptAll((attempt) => { for (const step of steps) attempt(step) })
}
