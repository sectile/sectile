import {
  applyLayerPresentationEvent,
  createLayerPresentationState,
  createLayerStackState,
  applyLayerStackEvent,
  getDismissLayer,
  getTopLayer,
  isLayerHidden,
  type LayerStackState,
  getInteractiveLayerIDs,
  type LayerDismissReason,
  type LayerInput,
  type LayerPolicy,
  type LayerPresentationState,
} from '@sectile/core/layer-stack'
import { attemptAll } from '@sectile/core/adapter-runtime'
import { failResult, okResult, SectileResultError, type Result } from '@sectile/core/result'
import type { CoreErrorCode } from '@sectile/core'
import { isEventInside } from '../../interact-outside.js'
import { connectLayerOrder } from '../../internal/layer-order.js'
import { connectTopLayerRegions } from './regions.js'
import type { TopLayerPainter } from './top-layer.js'

export type DOMLayerReparentErrorCode = CoreErrorCode | 'dom.layer-parent-ambiguous' | 'dom.layer-parent-inactive'
export type DOMLayerPresentationErrorCode = 'dom.layer-reentrant' | 'dom.layer-inactive' | 'dom.layer-subscribed'
export type LayerHostErrorCode = 'dom.layer-host-policy' | 'dom.layer-host-conflict' | 'dom.layer-host-unavailable' | 'dom.layer-host-participants' | 'dom.layer-host-capacity' | 'dom.layer-host-stale'
export type LayerHostTransferErrorCode = CoreErrorCode | 'dom.layer-host-unavailable' | 'dom.layer-host-capacity'
export type LayerReservationErrorCode = 'dom.layer-host-unavailable' | 'dom.layer-host-capacity' | 'item-ceiling-exceeded'
declare const layerReservationBrand: unique symbol
/** One document-owned admission slot. Release is idempotent after consumption. */
export interface LayerReservation {
  readonly [layerReservationBrand]: true
  release(): void
}
export interface LayerHostPolicy {
  /** Identity of the complete admitted paint profile. The caller owns CSS admission. */
  readonly key: string
  /** Number of backdrop/panel pairs, including retained exits. */
  readonly capacity: number
  /**
   * Paint hosted layers in the browser top layer as manual popovers, in Core
   * layer order. Sectile keeps dismissal, focus and modality; the caller owns
   * neutralizing the UA `[popover]` style. Ignored without the Popover API.
   */
  readonly topLayer?: boolean
}
export interface LayerHostConnection {
  readonly active: boolean
  /** Validate without publication; commit once only while document ownership is unchanged. */
  preparePolicy(policy: LayerHostPolicy, participants: readonly LayerHostConnection[]): Result<() => Result<void, LayerHostErrorCode>, LayerHostErrorCode>
  /** Atomically update the shared policy with every connected participant's consent. */
  reconfigure(policy: LayerHostPolicy, participants: readonly LayerHostConnection[]): Result<void, LayerHostErrorCode>
  /** Revoke admission; occupied generations retain their reservation until release. */
  disconnect(): void
}
interface LayerHostRecord {
  connection: LayerHostConnection | undefined
  readonly pending: Set<LayerReservation>
}
interface PendingLayerReservation {
  readonly host: LayerHostRecord | undefined
  readonly clear: () => void
}
export interface DOMLayerPresentationSnapshot {
  /** Revision at which this generation's phase or rank last changed. */
  readonly revision: number
  readonly generation: number
  readonly phase: 'active' | 'exiting' | 'closed'
  readonly order: number | null
  /** Filtered document-wide hosted paint rank; absent for headless generations. */
  readonly hostOrder?: number
}
export type DOMLayerPresentationListener = (snapshot: DOMLayerPresentationSnapshot) => void
export type DOMLayerPresentationSubscription = Result<() => void, DOMLayerPresentationErrorCode>
function hostFailure<Code extends LayerHostErrorCode>(code: Code): Result<never, Code> {
  return failResult('transition-rejection', code, 'Document layer host operation rejected.')
}
interface PresentationSubscriber {
  listener: DOMLayerPresentationListener | undefined
  snapshot: DOMLayerPresentationSnapshot
}

function presentationFailure(code: DOMLayerPresentationErrorCode): Result<never, DOMLayerPresentationErrorCode> {
  return failResult('transition-rejection', code, 'Layer presentation operation rejected.')
}

type CloseLayer = () => void
interface LayerEffects { readonly close: CloseLayer; readonly suspend?: () => void; readonly moved: (() => void) | undefined; backdrop: HTMLElement | undefined }
type OutsidePointerObserver = (event: PointerEvent) => void
interface OutsidePointerInput {
  /** The layer that the press closes, unless it lands on something that belongs to that layer. */
  readonly closes: number | undefined
  readonly focusGuard: number | undefined
}
export type DOMLayerSuspensionErrorCode = CoreErrorCode | 'dom.layer-suspension-unavailable'
export type DOMLayerDismissReason = LayerDismissReason | 'focus-leave'

export interface DOMLayerRegistration {
  readonly id: string
  readonly layer: LayerInput<string>
  readonly surface: HTMLElement
  readonly owner: Element
  readonly close: CloseLayer
  readonly suspend?: () => void
  /** Controlled hosts request dismissal before publishing their accepted close. */
  /** Asks the host to close; `input` is the native event that dismissed it. */
  readonly requestDismiss?: (reason: DOMLayerDismissReason, input?: Event) => boolean
  readonly retainExit?: boolean
  readonly layerHost?: LayerHostConnection | undefined
  readonly reservation?: LayerReservation | undefined
  /** Painted immediately below the surface when the host paints in the top layer. */
  readonly backdrop?: HTMLElement | undefined
  /** Called when a layer this one was opened from has moved. */
  readonly moved?: (() => void) | undefined
}

export interface DOMLayerManager {
  /** Prepare without publication; the single-use commit rejects a changed source. */
  prepare(registration: DOMLayerRegistration): Result<() => Result<void>>
  register(registration: DOMLayerRegistration): boolean
  close(id: string): boolean
  suspend(id: string): Result<void, DOMLayerSuspensionErrorCode>
  dismiss(id: string, reason: LayerDismissReason, input?: Event): boolean
  /** Ask the outermost layer that closes on focus leave, among those focus has left. */
  leaveFocus(ids: readonly string[], input: Event): boolean
  hasEscapeInput(event: KeyboardEvent): boolean
  setOutsidePointerObserver(observer: OutsidePointerObserver, enabled: boolean): void
  ownsOutsidePointer(id: string, event: Event): boolean
  guardsOutsidePointerFocus(id: string, event: PointerEvent): boolean
  getOrder(id: string): number | null
  getStack(): LayerStackState<string>
  /** Painted elements of every open or exiting layer opened from this one, at any depth. */
  getDescendantElements(id: string): readonly HTMLElement[]
  /** Called after each committed stack change has finished its closures. */
  observeLayers(observer: () => void): () => void
  /** Reports the paint order of one layer on each change, through a retained exit; null once released. */
  observeOrder(id: string, observer: (order: number | null) => void): () => void
  repaintTopLayer(): void
  assertWritable(): void
  subscribePresentation(id: string, listener: DOMLayerPresentationListener): DOMLayerPresentationSubscription
  getGeneration(id: string): number | undefined
  completeExit(id: string, generation: number): Result<void>
  reparent(id: string, parent: HTMLElement | null): Result<void, DOMLayerReparentErrorCode>
  connectHost(policy: LayerHostPolicy, painter?: TopLayerPainter): Result<LayerHostConnection, LayerHostErrorCode>
  reserve(host: LayerHostConnection | undefined): Result<LayerReservation, LayerReservationErrorCode>
  releaseReservation(reservation: LayerReservation): void
  transferHost(id: string, host: LayerHostConnection | undefined, accept: () => void): Result<void, LayerHostTransferErrorCode>
  configure(id: string, policy: LayerPolicy, accept: () => void): Result<void>
  /** Registers, replaces or releases the backdrop of a layer, open or not. */
  setBackdrop(id: string, backdrop: HTMLElement | undefined, accept: () => void): Result<void>
  /** Tells every layer opened from this one that it has moved. */
  moveDescendants(id: string): void
}

function freezePolicy(policy: LayerHostPolicy): LayerHostPolicy {
  return Object.freeze({ key: policy.key, capacity: policy.capacity, ...(policy.topLayer === true ? { topLayer: true } : {}) })
}

function samePolicy(left: LayerHostPolicy, right: LayerHostPolicy): boolean {
  return left.key === right.key && left.capacity === right.capacity && (left.topLayer === true) === (right.topLayer === true)
}

function paintedElements(registration: Pick<DOMLayerRegistration, 'surface' | 'backdrop'>): readonly HTMLElement[] {
  return Object.freeze(registration.backdrop === undefined ? [registration.surface] : [registration.backdrop, registration.surface])
}

function supportsPopover(element: HTMLElement): boolean {
  return typeof element.showPopover === 'function' && typeof element.hidePopover === 'function'
}

const managers = new WeakMap<object, DOMLayerManager>()
let nextLayerID = 0

export function createDOMLayerID(): string {
  nextLayerID += 1
  return `sectile-layer-${nextLayerID}`
}

export function getDOMLayerManager(root: HTMLElement): DOMLayerManager {
  const key = root.ownerDocument ?? root
  const existing = managers.get(key)
  if (existing !== undefined) return existing
  const manager = new ManagedDOMLayers(root.ownerDocument, key)
  managers.set(key, manager)
  return manager
}

class ManagedDOMLayers implements DOMLayerManager {
  readonly #document: Document | undefined
  #state: LayerPresentationState<string> = createLayerPresentationState<string>()
  #interactiveLayers: readonly string[] | undefined
  readonly #close = new Map<string, LayerEffects>()
  readonly #surfaces = new Map<string, HTMLElement>()
  readonly #dismissRequests = new Map<string, NonNullable<DOMLayerRegistration['requestDismiss']>>()
  readonly #outsidePointerObservers = new Set<OutsidePointerObserver>()
  readonly #outsidePointerInputs = new WeakMap<Event, OutsidePointerInput>()
  readonly #escapeInputs = new WeakMap<KeyboardEvent, number>()
  readonly #closing = new Set<string>()
  #orders = new Map<string, number>()
  #generations = new Map<string, number>()
  #presentations = new Map<number, DOMLayerPresentationSnapshot>()
  readonly #subscribers = new Map<number, PresentationSubscriber>()
  readonly #hosts = new Map<LayerHostConnection, LayerHostRecord>()
  readonly #hosted = new Map<number, LayerHostRecord>()
  readonly #reservations = new Map<LayerReservation, PendingLayerReservation>()
  #hostedPending = 0
  /** Elements each hosted generation paints, bottom first; retained through exit. */
  readonly #painted = new Map<number, readonly HTMLElement[]>()
  /** An exiting layer has left the stack, so its opener and elements are kept for layer observers. */
  readonly #exiting = new Map<number, { readonly parentID: string | null; readonly elements: readonly HTMLElement[] }>()
  readonly #layerObservers = new Set<() => void>()
  readonly #orderObservers = new Map<string, { readonly observer: (order: number | null) => void; order: number | null }>()
  /** Elements this manager currently shows in the top layer, in show order. */
  #topLayer: readonly HTMLElement[] = []
  /** Persistent regions painted above hosted layers, in attachment order. */
  readonly #regions: readonly HTMLElement[]
  /** Supplied by the public layer host entry; absent hosts paint nothing. */
  #painter: TopLayerPainter | undefined
  #hostPolicy: LayerHostPolicy | undefined
  #hostRevision = 0
  #projectionRevision = 0
  #notifying = false

  public constructor(document: Document | undefined, key: object) {
    this.#document = document
    this.#regions = connectTopLayerRegions(key, () => this.#paintTopLayer())
    connectLayerOrder(key, () => this.#topGeneration())
  }

  /** The visible layer above all others. A tooltip is above none, because it lets a press beside it through. */
  #topGeneration(): number {
    const { stack } = this.#state
    for (let index = stack.layers.length - 1; index >= 0; index -= 1) {
      const { id, mode } = stack.layers[index]!
      if (mode !== 'tooltip' && !isLayerHidden(stack, id)) return this.#generations.get(id) ?? 0
    }
    return 0
  }

  readonly #capturePointer = (event: PointerEvent): void => {
    this.#outsidePointerInputs.set(event, { closes: this.#outsideLayer(event), focusGuard: this.#outsideFocusGuard(event) })
  }

  readonly #captureEscape = (event: KeyboardEvent): void => {
    if (event.key !== 'Escape' || event.isComposing) return
    const layer = getDismissLayer(this.#state.stack, 'escape')
    const generation = layer === null ? undefined : this.#generations.get(layer.id)
    if (generation !== undefined) this.#escapeInputs.set(event, generation)
  }

  readonly #bubbleEscape = (event: KeyboardEvent): void => {
    const generation = this.#escapeInputs.get(event)
    if (generation === undefined) return
    this.#escapeInputs.delete(event)
    // Focused controls can own Escape. A changed layer stack cannot retarget it.
    if (event.defaultPrevented) return
    const layer = getDismissLayer(this.#state.stack, 'escape')
    if (layer !== null && this.#generations.get(layer.id) === generation) this.dismiss(layer.id, 'escape', event)
  }

  public connectHost(policy: LayerHostPolicy, painter?: TopLayerPainter): Result<LayerHostConnection, LayerHostErrorCode> {
    this.assertWritable()
    this.#painter ??= painter
    if (!this.#validHostPolicy(policy)) return this.#hostFailure('dom.layer-host-policy')
    if (this.#hostPolicy !== undefined && !samePolicy(this.#hostPolicy, policy)) return this.#hostFailure('dom.layer-host-conflict')
    const record: LayerHostRecord = { connection: undefined, pending: new Set() }
    let manager: ManagedDOMLayers | undefined = this
    const connection: LayerHostConnection = Object.freeze({
      get active() { return record.connection !== undefined },
      preparePolicy: (next: LayerHostPolicy, participants: readonly LayerHostConnection[]) => manager === undefined ? hostFailure('dom.layer-host-unavailable') : manager.#prepareHostPolicy(connection, next, participants),
      reconfigure: (next: LayerHostPolicy, participants: readonly LayerHostConnection[]) => manager === undefined ? hostFailure('dom.layer-host-unavailable') : manager.#reconfigureHosts(connection, next, participants),
      disconnect: () => {
        const current = manager
        if (current === undefined) return
        current.assertWritable()
        for (const reservation of record.pending) current.#releaseReservation(reservation)
        manager = undefined
        record.connection = undefined
        current.#hosts.delete(connection)
        current.#hostRevision++
        current.#retireHostPolicy()
      },
    })
    record.connection = connection
    this.#hosts.set(connection, record)
    this.#hostPolicy ??= freezePolicy(policy)
    this.#hostRevision++
    return okResult<LayerHostConnection, LayerHostErrorCode>(connection)
  }

  #validHostPolicy(policy: LayerHostPolicy): boolean {
    return policy !== null && typeof policy === 'object' && typeof policy.key === 'string' && policy.key.length > 0 && Number.isSafeInteger(policy.capacity) && policy.capacity >= 0
      && (policy.topLayer === undefined || typeof policy.topLayer === 'boolean')
  }

  public reserve(host: LayerHostConnection | undefined): Result<LayerReservation, LayerReservationErrorCode> {
    this.assertWritable()
    const record = host === undefined ? undefined : this.#hosts.get(host)
    if (host !== undefined && record === undefined) return hostFailure('dom.layer-host-unavailable')
    if (this.#state.presentations.length + this.#reservations.size >= this.#state.maxItems) {
      return failResult('resource-rejection', 'item-ceiling-exceeded', 'Document layer capacity is exhausted.')
    }
    if (record !== undefined && this.#hosted.size + this.#hostedPending >= this.#hostPolicy!.capacity) return hostFailure('dom.layer-host-capacity')
    let manager: ManagedDOMLayers | undefined = this
    const reservation = Object.freeze({ release: () => {
      if (manager === undefined) return
      manager.assertWritable()
      manager.#releaseReservation(reservation)
    } }) as LayerReservation
    this.#reservations.set(reservation, { host: record, clear: () => { manager = undefined } })
    if (record !== undefined) { record.pending.add(reservation); this.#hostedPending++ }
    this.#hostRevision++
    return okResult<LayerReservation, LayerReservationErrorCode>(reservation)
  }

  #releaseReservation(reservation: LayerReservation): void {
    const pending = this.#reservations.get(reservation)
    if (pending === undefined) return
    this.#reservations.delete(reservation)
    if (pending.host !== undefined) { pending.host.pending.delete(reservation); this.#hostedPending-- }
    pending.clear()
    this.#hostRevision++
    this.#retireHostPolicy()
  }

  public releaseReservation(reservation: LayerReservation): void {
    this.assertWritable()
    this.#releaseReservation(reservation)
  }

  #hostFailure<Code extends LayerHostErrorCode>(code: Code): Result<never, Code> {
    return hostFailure(code)
  }

  #reconfigureHosts(connection: LayerHostConnection, policy: LayerHostPolicy, participants: readonly LayerHostConnection[]): Result<void, LayerHostErrorCode> {
    const prepared = this.#prepareHostPolicy(connection, policy, participants)
    return prepared.ok ? prepared.value() : prepared
  }

  #prepareHostPolicy(connection: LayerHostConnection, policy: LayerHostPolicy, participants: readonly LayerHostConnection[]): Result<() => Result<void, LayerHostErrorCode>, LayerHostErrorCode> {
    this.assertWritable()
    if (!this.#hosts.has(connection)) return this.#hostFailure('dom.layer-host-unavailable')
    if (!this.#validHostPolicy(policy)) return this.#hostFailure('dom.layer-host-policy')
    if (participants.length !== this.#hosts.size) return this.#hostFailure('dom.layer-host-participants')
    const seen = new Set<LayerHostConnection>()
    for (const participant of participants) {
      if (!this.#hosts.has(participant) || seen.has(participant)) return this.#hostFailure('dom.layer-host-participants')
      seen.add(participant)
    }
    if (policy.capacity < this.#hosted.size + this.#hostedPending) return this.#hostFailure('dom.layer-host-capacity')
    // A retired owner cannot consent to changing CSS while its exit is painted.
    for (const record of this.#hosted.values()) if (record.connection === undefined) return this.#hostFailure('dom.layer-host-unavailable')
    const candidate = freezePolicy(policy)
    if (candidate.topLayer === true && !this.#paintable([...this.#painted.values()].flat())) return this.#hostFailure('dom.layer-host-policy')
    const revision = this.#hostRevision
    let source: LayerPresentationState<string> | undefined = this.#state
    let manager: ManagedDOMLayers | undefined = this
    return okResult<() => Result<void, LayerHostErrorCode>, LayerHostErrorCode>(() => {
      const current = manager
      if (current === undefined) return hostFailure('dom.layer-host-stale')
      current.assertWritable()
      const expected = source
      manager = undefined; source = undefined
      if (expected !== current.#state || revision !== current.#hostRevision) {
        return hostFailure('dom.layer-host-stale')
      }
      if (current.#hostPolicy === undefined || !samePolicy(candidate, current.#hostPolicy)) {
        current.#hostPolicy = candidate
        current.#hostRevision++
        current.#paintTopLayer()
      }
      return okResult<void, LayerHostErrorCode>(undefined)
    })
  }

  #retireHostPolicy(): void {
    if (this.#hosts.size === 0 && this.#hosted.size === 0 && this.#hostedPending === 0) this.#hostPolicy = undefined
  }

  public transferHost(id: string, host: LayerHostConnection | undefined, accept: () => void): Result<void, LayerHostTransferErrorCode> {
    this.assertWritable()
    const target = host === undefined ? undefined : this.#hosts.get(host)
    if (host !== undefined && target === undefined) return this.#hostFailure('dom.layer-host-unavailable')
    const generation = this.#generations.get(id)
    if (generation === undefined) {
      // A closed owner can change its next opening without reserving paint.
      accept()
      return okResult<void, LayerHostTransferErrorCode>(undefined)
    }
    const source = this.#hosted.get(generation)
    if (source === target) { accept(); return okResult<void, LayerHostTransferErrorCode>(undefined) }
    if (source === undefined && target !== undefined && this.#hosted.size + this.#hostedPending >= this.#hostPolicy!.capacity) return this.#hostFailure('dom.layer-host-capacity')
    const surface = this.#surfaces.get(id)
    const painted = surface === undefined ? undefined : paintedElements({ surface, backdrop: this.#close.get(id)?.backdrop })
    if (source === undefined && painted !== undefined && this.#hostPolicy?.topLayer === true && !this.#paintable(painted)) return this.#hostFailure('dom.layer-host-unavailable')
    if (target === undefined) { this.#hosted.delete(generation); this.#painted.delete(generation) }
    else {
      this.#hosted.set(generation, target)
      if (source === undefined && painted !== undefined) this.#painted.set(generation, painted)
    }
    this.#hostRevision++
    // Install the future-open owner before observers see the committed transfer.
    accept()
    try { if (source === undefined || target === undefined) this.#commit(this.#state, [], undefined, true) }
    finally { this.#retireHostPolicy() }
    return okResult<void, LayerHostTransferErrorCode>(undefined)
  }

  public configure(id: string, policy: LayerPolicy, accept: () => void): Result<void> {
    this.assertWritable()
    if (!this.#orders.has(id)) {
      const checked = applyLayerStackEvent(createLayerStackState([{ id }]), { type: 'configure-layer', id, policy })
      if (!checked.ok) return checked
      this.#hostRevision++
      accept(); return okResult(undefined)
    }
    const changed = applyLayerPresentationEvent(this.#state, { type: 'configure-layer', id, policy })
    if (!changed.ok) return changed
    // Policy changes preserve every paint snapshot and rank; no projection publication is needed.
    this.#state = changed.value.state
    this.#interactiveLayers = undefined
    this.#hostRevision++
    accept(); return okResult(undefined)
  }

  public setBackdrop(id: string, backdrop: HTMLElement | undefined, accept: () => void): Result<void> {
    this.assertWritable()
    const effects = this.#close.get(id), surface = this.#surfaces.get(id), generation = this.#generations.get(id)
    const hosted = effects !== undefined && surface !== undefined && generation !== undefined && this.#painted.has(generation)
    if (hosted) {
      const painted = paintedElements({ surface, backdrop })
      if (this.#hostPolicy?.topLayer === true && !this.#paintable(painted)) {
        return failResult('transition-rejection', 'layer-presentation-state-invalid', 'A top-layer host cannot adopt an element whose popover attribute belongs to the caller.')
      }
      this.#painted.set(generation, painted)
    }
    this.#hostRevision++
    if (effects !== undefined) effects.backdrop = backdrop
    accept()
    if (hosted) this.#paintTopLayer()
    // A modal ancestor keeps the elements of its descendants interactive.
    if (effects !== undefined) for (const observer of this.#layerObservers) observer()
    return okResult(undefined)
  }

  public moveDescendants(id: string): void {
    const owners = new Set([id])
    // Parents precede their children in the stack.
    for (const layer of this.#state.stack.layers) {
      if (layer.parentID === null || !owners.has(layer.parentID)) continue
      owners.add(layer.id)
      this.#close.get(layer.id)?.moved?.()
    }
  }

  public assertWritable(): void {
    if (this.#notifying) {
      const result = presentationFailure('dom.layer-reentrant')
      if (!result.ok) throw new SectileResultError(result.error)
    }
  }

  public subscribePresentation(id: string, listener: DOMLayerPresentationListener): DOMLayerPresentationSubscription {
    if (this.#notifying) return presentationFailure('dom.layer-reentrant')
    const generation = this.#generations.get(id)
    if (generation === undefined || this.#presentations.get(generation)?.phase !== 'active') return presentationFailure('dom.layer-inactive')
    if (this.#subscribers.has(generation)) return presentationFailure('dom.layer-subscribed')
    const subscriber: PresentationSubscriber = { listener, snapshot: this.#presentations.get(generation)! }
    this.#subscribers.set(generation, subscriber)
    const disconnect = (): void => {
      subscriber.listener = undefined
      // A stale disposer must not remove a replacement subscriber.
      if (this.#subscribers.get(generation) === subscriber) this.#subscribers.delete(generation)
    }
    this.#notifying = true
    try { listener(subscriber.snapshot) }
    catch (error) { disconnect(); throw error }
    finally { this.#notifying = false }
    return okResult(disconnect)
  }

  public prepare(registration: DOMLayerRegistration): Result<() => Result<void>> {
    this.assertWritable()
    const source = this.#state
    if (this.#orders.has(registration.id)) return this.#admission(registration, source, source)
    let candidate = this.#state
    const previousGeneration = this.#generations.get(registration.id)
    const reservation = registration.reservation === undefined ? undefined : this.#reservations.get(registration.reservation)
    if (registration.reservation !== undefined && (reservation === undefined || reservation.host !== (registration.layerHost === undefined ? undefined : this.#hosts.get(registration.layerHost)))) {
      return failResult('transition-rejection', 'layer-presentation-state-invalid', 'The admission reservation is unavailable or belongs to another document or host.')
    }
    const occupied = source.presentations.length + this.#reservations.size - (reservation === undefined ? 0 : 1) - (previousGeneration === undefined ? 0 : 1)
    if (occupied >= source.maxItems) return failResult('resource-rejection', 'item-ceiling-exceeded', 'Document layer capacity is exhausted.')
    if (registration.layerHost !== undefined) {
      if (!this.#hosts.has(registration.layerHost)) return failResult('transition-rejection', 'layer-presentation-state-invalid', 'The layer host is disconnected or belongs to another document.')
      if (this.#hostPolicy?.topLayer === true && !this.#paintable(paintedElements(registration))) {
        return failResult('transition-rejection', 'layer-presentation-state-invalid', 'A top-layer host cannot adopt an element whose popover attribute belongs to the caller.')
      }
      const occupied = this.#hosted.size + this.#hostedPending - (reservation === undefined ? 0 : 1) - (previousGeneration !== undefined && this.#hosted.has(previousGeneration) ? 1 : 0)
      if (occupied >= this.#hostPolicy!.capacity) return failResult('transition-rejection', 'item-ceiling-exceeded', 'The shared document layer host capacity is exhausted.')
    }
    if (previousGeneration !== undefined) {
      const released = applyLayerPresentationEvent(candidate, { type: 'release-layer', id: registration.id, generation: previousGeneration })
      if (!released.ok) return released
      candidate = released.value.state
    }
    const parentID = registration.layer.parentID === undefined
      ? this.#implicitParentID(registration.owner)
      : registration.layer.parentID
    const result = applyLayerPresentationEvent(candidate, {
      type: 'open-layer',
      layer: { ...registration.layer, parentID },
    })
    if (!result.ok) return result
    candidate = result.value.state
    if (registration.retainExit === true) {
      const retained = applyLayerPresentationEvent(candidate, {
        type: 'retain-layer', id: registration.id, generation: candidate.presentations.at(-1)!.generation,
      })
      if (!retained.ok) return retained
      candidate = retained.value.state
    }
    return this.#admission(registration, source, candidate)
  }

  #admission(registration: DOMLayerRegistration, source: LayerPresentationState<string>, candidate: LayerPresentationState<string>): Result<() => Result<void>> {
    const hostRevision = this.#hostRevision
    const reservation = registration.reservation
    const hostRecord = registration.layerHost === undefined ? undefined : this.#hosts.get(registration.layerHost)
    let pending: LayerPresentationState<string> | undefined = candidate
    return okResult(() => {
      this.assertWritable()
      const prepared = pending
      pending = undefined
      if (prepared === undefined || source !== this.#state || hostRevision !== this.#hostRevision) return failResult('transition-rejection', 'stale-revision', 'Layer admission no longer matches its canonical source.')
      if (prepared === source) return okResult(undefined)
      if (reservation !== undefined) this.#releaseReservation(reservation)
      this.#close.set(registration.id, { close: registration.close, ...(registration.suspend === undefined ? {} : { suspend: registration.suspend }),
        moved: registration.moved, backdrop: registration.backdrop })
      this.#surfaces.set(registration.id, registration.surface)
      if (registration.requestDismiss !== undefined) this.#dismissRequests.set(registration.id, registration.requestDismiss)
      if (hostRecord !== undefined) {
        const generation = prepared.presentations.at(-1)!.generation
        this.#hosted.set(generation, hostRecord)
        this.#painted.set(generation, paintedElements(registration))
      }
      this.#commit(prepared, [])
      return okResult(undefined)
    })
  }

  public register(registration: DOMLayerRegistration): boolean {
    const prepared = this.prepare(registration)
    return prepared.ok && prepared.value().ok
  }

  public close(id: string): boolean {
    this.assertWritable()
    if (this.#closing.has(id)) return true
    const result = applyLayerPresentationEvent(this.#state, { type: 'close-layer', id })
    if (!result.ok) return false
    this.#commit(result.value.state, result.value.commands.map((command) => command.id), id)
    return true
  }

  public dismiss(id: string, reason: LayerDismissReason, input?: Event): boolean {
    this.assertWritable()
    const { stack } = this.#state
    if (getDismissLayer(stack, reason)?.id !== id || (reason === 'interact-outside' && input !== undefined && !this.ownsOutsidePointer(id, input))) return false
    const result = applyLayerPresentationEvent(this.#state, { type: 'dismiss-top', reason })
    if (!result.ok || result.value.commands.length === 0) return false
    // Admission is canonical, but a controlled close request is not acceptance.
    // The host's ordinary controller refresh commits only its actual open value.
    const request = this.#dismissRequests.get(id)
    const escape = reason === 'escape' ? input : undefined
    const generation = escape === undefined ? undefined : this.#generations.get(id)
    let accepted = false
    try {
      if (request !== undefined) accepted = request(reason, input)
      else {
        this.#commit(result.value.state, result.value.commands.map((command) => command.id))
        accepted = true
      }
      return accepted
    } finally {
      // A close effect can throw after the stack has already changed.
      if (escape !== undefined && (accepted || generation !== this.#generations.get(id) || getTopLayer(this.#state.stack)?.id !== getTopLayer(stack)?.id)) {
        escape.preventDefault()
        escape.stopImmediatePropagation?.()
      }
    }
  }

  public leaveFocus(ids: readonly string[], input: Event): boolean {
    this.assertWritable()
    const result = applyLayerPresentationEvent(this.#state, { type: 'leave-focus', ids })
    if (!result.ok) return false
    // Core lists the descendants first; the layer it chose closes last.
    const chosen = result.value.commands.at(-1)
    if (chosen === undefined) return false
    const request = this.#dismissRequests.get(chosen.id)
    if (request !== undefined) return request('focus-leave', input)
    this.#commit(result.value.state, result.value.commands.map((command) => command.id))
    return true
  }

  public suspend(id: string): Result<void, DOMLayerSuspensionErrorCode> {
    this.assertWritable()
    if (!this.#orders.has(id)) {
      const generation = this.#generations.get(id)
      return generation === undefined ? okResult(undefined) : this.completeExit(id, generation)
    }
    const result = applyLayerPresentationEvent(this.#state, { type: 'retire-layer', id })
    if (!result.ok) return result
    const ids = result.value.commands.map(command => command.id)
    for (const closing of ids) {
      if (closing !== id && this.#close.get(closing)?.suspend === undefined) {
        return failResult('resource-rejection', 'dom.layer-suspension-unavailable', 'A descendant has no native suspension capability.')
      }
    }
    this.#commit(result.value.state, ids, id, false, 'suspend')
    return okResult(undefined)
  }

  public hasEscapeInput(event: KeyboardEvent): boolean {
    return this.#escapeInputs.has(event)
  }

  public setOutsidePointerObserver(observer: OutsidePointerObserver, enabled: boolean): void {
    if (enabled) {
      if (this.#outsidePointerObservers.has(observer)) return
      // Capture authority before native observers run. Native dispatch owns their ordering and propagation.
      if (this.#outsidePointerObservers.size === 0) this.#document?.addEventListener?.('pointerdown', this.#capturePointer, true)
      this.#outsidePointerObservers.add(observer)
      this.#document?.addEventListener?.('pointerdown', observer, true)
    } else if (this.#outsidePointerObservers.delete(observer)) {
      this.#document?.removeEventListener?.('pointerdown', observer, true)
      if (this.#outsidePointerObservers.size === 0) this.#document?.removeEventListener?.('pointerdown', this.#capturePointer, true)
    }
  }

  public ownsOutsidePointer(id: string, event: Event): boolean {
    const closes = this.#outsidePointerInputs.get(event)?.closes
    return closes !== undefined && closes === this.#generations.get(id)
  }

  public guardsOutsidePointerFocus(id: string, event: PointerEvent): boolean {
    const guard = this.#outsidePointerInputs.get(event)?.focusGuard
    return guard !== undefined && guard === this.#generations.get(id)
  }

  #outsideLayer(event: PointerEvent): number | undefined {
    const { stack } = this.#state, layer = getDismissLayer(stack, 'interact-outside')
    if (layer === null) return undefined
    // A tooltip above lets through a press beside it, not one on itself.
    for (let index = stack.layers.length - 1; stack.layers[index] !== layer; index--) {
      const surface = this.#surfaces.get(stack.layers[index]!.id)
      if (surface !== undefined && isEventInside(event, surface)) return undefined
    }
    return this.#generations.get(layer.id)
  }

  #outsideFocusGuard(event: PointerEvent): number | undefined {
    if (event.button !== 0) return undefined
    const stack = this.#state.stack
    const ids = this.#interactiveLayers ??= getInteractiveLayerIDs(stack)
    // Hidden layers leave gaps, so the set is not a suffix of the stack.
    const modal = stack.layers.find(layer => layer.id === ids[0])
    if (modal?.mode !== 'modal') return undefined
    for (const candidate of ids) {
      const surface = this.#surfaces.get(candidate)
      if (surface !== undefined && isEventInside(event, surface)) return undefined
    }
    return this.#generations.get(modal.id)
  }

  /** Removing a shown popover from the document hides it; a completed move paints it back. */
  public repaintTopLayer(): void { this.#paintTopLayer() }

  public getOrder(id: string): number | null {
    return this.#orders.get(id) ?? null
  }

  public getGeneration(id: string): number | undefined { return this.#generations.get(id) }

  public getStack(): LayerStackState<string> { return this.#state.stack }

  public getDescendantElements(id: string): readonly HTMLElement[] {
    const parents = new Map(this.#state.stack.layers.map(layer => [this.#generations.get(layer.id), layer.parentID]))
    const owners = new Set([id])
    const elements: HTMLElement[] = []
    // Paint order places every layer after the one that opened it.
    for (const entry of this.#state.presentations) {
      const exited = this.#exiting.get(entry.generation)
      const parentID = parents.has(entry.generation) ? parents.get(entry.generation) : exited?.parentID
      if (parentID === undefined || parentID === null || !owners.has(parentID)) continue
      owners.add(entry.id)
      elements.push(...(parents.has(entry.generation) ? this.#activeElements(entry.id) : exited!.elements))
    }
    return elements
  }

  #activeElements(id: string): readonly HTMLElement[] {
    const surface = this.#surfaces.get(id)
    return surface === undefined ? [] : paintedElements({ surface, backdrop: this.#close.get(id)?.backdrop })
  }

  public observeLayers(observer: () => void): () => void {
    this.#layerObservers.add(observer)
    return () => { this.#layerObservers.delete(observer) }
  }

  public observeOrder(id: string, observer: (order: number | null) => void): () => void {
    this.#orderObservers.set(id, { observer, order: null })
    return () => { this.#orderObservers.delete(id) }
  }

  public completeExit(id: string, generation: number): Result<void> {
    this.assertWritable()
    if (this.#presentations.get(generation)?.phase === 'active') return okResult(undefined)
    const result = applyLayerPresentationEvent(this.#state, { type: 'release-layer', id, generation })
    if (!result.ok) return result
    this.#commit(result.value.state, [])
    return okResult(undefined)
  }

  public reparent(id: string, parent: HTMLElement | null): Result<void, DOMLayerReparentErrorCode> {
    this.assertWritable()
    let parentID: string | null = null
    if (parent !== null) {
      for (const [candidate, surface] of this.#surfaces) {
        if (surface !== parent || !this.#orders.has(candidate)) continue
        if (parentID !== null) return failResult('transition-rejection', 'dom.layer-parent-ambiguous', 'The parent surface has multiple active registrations.')
        parentID = candidate
      }
      if (parentID === null) return failResult('transition-rejection', 'dom.layer-parent-inactive', 'The parent surface must have one active registration in this document.')
    }
    const result = applyLayerPresentationEvent(this.#state, { type: 'reparent-layer', id, parentID })
    if (!result.ok) return result
    this.#commit(result.value.state, [])
    return okResult(undefined)
  }

  #commit(state: LayerPresentationState<string>, closed: readonly string[], initiatingID?: string, hostChanged = false, effect: 'close' | 'suspend' = 'close'): void {
    if (state === this.#state && !hostChanged) return
    const revision = Math.max(state.revision, this.#projectionRevision + 1)
    const presentations = new Map<number, DOMLayerPresentationSnapshot>()
    const generations = new Map<string, number>()
    const orders = new Map<string, number>()
    let hostOrder = 0
    for (const entry of state.presentations) {
      const previous = this.#presentations.get(entry.generation)
      const rank = this.#hosted.has(entry.generation) ? hostOrder++ : undefined
      const snapshot = previous?.phase === entry.phase && previous.order === entry.order && previous.hostOrder === rank
        ? previous : Object.freeze({ revision, generation: entry.generation, phase: entry.phase, order: entry.order, ...(rank === undefined ? {} : { hostOrder: rank }) })
      presentations.set(entry.generation, snapshot)
      generations.set(entry.id, entry.generation)
      if (entry.phase === 'active') {
        orders.set(entry.id, orders.size)
      }
    }
    for (const generation of this.#hosted.keys()) if (!presentations.has(generation)) this.#hosted.delete(generation)
    for (const generation of this.#painted.keys()) if (!presentations.has(generation)) this.#painted.delete(generation)
    this.#retireHostPolicy()
    // Captured before closures release the surfaces; without an observer nothing needs them.
    if (this.#layerObservers.size !== 0) {
      for (const layer of this.#state.stack.layers) {
        const generation = this.#generations.get(layer.id)
        if (generation === undefined || presentations.get(generation)?.phase !== 'exiting') continue
        this.#exiting.set(generation, { parentID: layer.parentID, elements: this.#activeElements(layer.id) })
      }
    }
    for (const generation of this.#exiting.keys()) if (!presentations.has(generation)) this.#exiting.delete(generation)
    this.#state = state
    this.#interactiveLayers = undefined
    this.#projectionRevision = revision
    const hadActiveLayers = this.#orders.size !== 0
    this.#orders = orders
    this.#generations = generations
    this.#presentations = presentations
    // Synchronous with admission, so a surface is shown before its initial focus.
    this.#paintTopLayer()
    if (!hadActiveLayers && orders.size !== 0) {
      this.#document?.addEventListener?.('keydown', this.#captureEscape, true)
      this.#document?.addEventListener?.('keydown', this.#bubbleEscape)
    } else if (hadActiveLayers && orders.size === 0) {
      this.#document?.removeEventListener?.('keydown', this.#captureEscape, true)
      this.#document?.removeEventListener?.('keydown', this.#bubbleEscape)
    }
    attemptAll((attempt) => {
      this.#notifying = true
      try {
        // Before presentation listeners, so they read a surface that already carries its order.
        for (const [id, entry] of this.#orderObservers) {
          const generation = generations.get(id)
          const order = generation === undefined ? null : presentations.get(generation)?.order ?? null
          if (order === entry.order) continue
          entry.order = order
          attempt(() => { entry.observer(order) })
        }
        for (const [generation, subscriber] of this.#subscribers) {
          const next = presentations.get(generation) ?? Object.freeze({
            revision, generation, phase: 'closed' as const, order: null,
          })
          if (next === subscriber.snapshot) continue
          subscriber.snapshot = next
          attempt(() => { subscriber.listener?.(next) })
          if (next.phase === 'closed') {
            subscriber.listener = undefined
            this.#subscribers.delete(generation)
          }
        }
      } finally { this.#notifying = false }
      attempt(() => { this.#executeClosures(closed, initiatingID, effect) })
      // After closures, so a closing layer can return focus before it is isolated again.
      for (const observer of this.#layerObservers) attempt(observer)
    })
  }

  /** Elements outside this manager's ownership must not carry a caller popover attribute. */
  #paintable(elements: readonly HTMLElement[]): boolean {
    return elements.every(element => !supportsPopover(element) || !element.hasAttribute('popover') || this.#topLayer.includes(element))
  }

  /** Project Core paint order onto the top layer through the host's painter. */
  #paintTopLayer(): void {
    const painter = this.#painter, enabled = painter !== undefined && this.#hostPolicy?.topLayer === true, current = this.#topLayer
    // Hosts without top-layer painting pay no projection work per commit.
    if (painter === undefined || (!enabled && current.length === 0)) return
    const desired: HTMLElement[] = [], wanted = new Set<HTMLElement>()
    if (enabled) {
      for (const entry of this.#state.presentations) {
        if (!this.#hosted.has(entry.generation)) continue
        for (const element of this.#painted.get(entry.generation) ?? []) {
          if (supportsPopover(element) && element.isConnected && !wanted.has(element)) { wanted.add(element); desired.push(element) }
        }
      }
      // Regions join only above painted layers; a caller-owned popover stays the caller's.
      if (desired.length !== 0) {
        for (const region of this.#regions) {
          if (!supportsPopover(region) || !region.isConnected || wanted.has(region) || !this.#paintable([region])) continue
          wanted.add(region); desired.push(region)
        }
      }
    }
    if (current.length === 0 && desired.length === 0) return
    this.#topLayer = painter(this.#document, current, desired, wanted)
  }

  #implicitParentID(owner: Element): string | null {
    for (let index = this.#state.stack.layers.length - 1; index >= 0; index -= 1) {
      const layer = this.#state.stack.layers[index]!
      if (this.#surfaces.get(layer.id)?.contains?.(owner) === true) return layer.id
    }
    return null
  }

  #executeClosures(ids: readonly string[], initiatingID?: string, effect: 'close' | 'suspend' = 'close'): void {
    // Every callback completes an already-committed closure, so the rest runs also when one fails.
    attemptAll((attempt) => {
      for (const id of ids) {
        const effects = this.#close.get(id)
        const close = effect === 'close' ? effects?.close : effects?.suspend
        this.#close.delete(id)
        this.#surfaces.delete(id)
        this.#dismissRequests.delete(id)
        if (id === initiatingID || close === undefined) continue
        this.#closing.add(id)
        attempt(close)
        this.#closing.delete(id)
      }
    })
  }
}
