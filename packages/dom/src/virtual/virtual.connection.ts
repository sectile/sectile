import type {
  VirtualAnchor,
  VirtualPoint,
  VirtualRect,
  VirtualLayoutStrategy,
  VirtualLayoutPlan,
  VirtualPlacement,
  VirtualQueryInput,
  VirtualInsets,
  VirtualLayoutMutation,
  VirtualMeasurementRepair,
  VirtualScrollAlignment,
} from '@sectile/virtual/layout'
import type { VirtualSurfaceFrame } from '@sectile/virtual/surface'
import type { StableID, SectileError } from '@sectile/core'
import type {
  VirtualizerOptions,
  VirtualizerConnection,
  VirtualizerMutationOptions,
  VirtualMeasurementResolver,
  VirtualMeasurementBatchResolver,
  VirtualMeasurementContext,
  VirtualViewportReader,
  VirtualScrollWriter,
  VirtualizerEnvironment,
  DOMVirtualResult,
} from './virtual.contracts.js'
import type { VirtualScrollHost, VirtualScrollPaint } from './scroll-host.js'
import type { VirtualErrorCode } from '@sectile/virtual'
import {
  createScrollHost,
  browserEnvironment,
  readHostSurfaceFrame,
  requireOwned,
  clampHostScroll,
  hasLeftwardScroll,
  hostHasBox,
  connectVirtualScrollPaint,
} from './scroll-host.js'
import { isScrollJump, normalizeViewportInsets, scrollPrefetch, sameOverscan, sameInsets, sameRect } from './virtual-viewport.js'
import { unwrap, SectileResultError } from '@sectile/core/result'
import { pointDelta, rectContainsRect } from '@sectile/core/geometry'
import {
  toVirtualViewport,
  toScrollportPoint,
  createVirtualSurfaceFrame,
  surfaceFrameScrollDelta,
} from '@sectile/virtual/surface'

const ZERO_POINT: VirtualPoint = /* @__PURE__ */ Object.freeze({ x: 0, y: 0 })

type FramePreparation<ID extends StableID> = readonly [
  previousFrame: VirtualSurfaceFrame,
  nextFrame: VirtualSurfaceFrame,
  scrollportViewport: VirtualRect,
  dirty: boolean,
  selection: { anchor?: VirtualAnchor<ID> | null },
]

interface ScrollCorrection<ID extends StableID> {
  readonly anchor: VirtualAnchor<ID> | null
  readonly target: VirtualPoint
  readonly measurementRepair?: VirtualMeasurementRepair | undefined
  /** A mutation left no entry to follow: the anchor of this unsettled viewport is none, not the one the plan names. */
  readonly none?: true
}

interface FinishFrameOptions {
  readonly forceQuery?: boolean
  readonly replaceTarget?: boolean
  readonly settleCorrection?: boolean
  /** The owner changed the list, rather than a scroll or a measurement. */
  readonly rearranges?: boolean
  readonly measureItems?: boolean | undefined
  readonly measurementRepair?: VirtualMeasurementRepair | undefined
  /** The anchor a mutation measured its delta against when it replaced the selected one; undefined when it stayed. */
  readonly anchor?: VirtualAnchor | null | undefined
}

type ItemRegistration<ID extends StableID> = readonly [
  id: ID,
  element: HTMLElement,
  token: object,
]

interface MeasuredScrollTarget<ID extends StableID> {
  readonly id: ID
  readonly alignment: VirtualScrollAlignment
  x: number
  y: number
}

export function createVirtualizer<
  State,
  ID extends StableID,
  Measurement,
  Mutation,
>(
  options: VirtualizerOptions<State, ID, Measurement, Mutation>,
): VirtualizerConnection<State, ID, Measurement, Mutation> {
  return new DOMVirtualizer(options)
}

class DOMVirtualizer<
  State,
  ID extends StableID,
  Measurement,
  Mutation,
> implements VirtualizerConnection<State, ID, Measurement, Mutation> {
  readonly #host: VirtualScrollHost
  #leftwardScroll: boolean
  #surfaceLeftward: boolean
  readonly #strategy: VirtualLayoutStrategy<State, ID, Measurement, Mutation>
  readonly #measure:
    VirtualMeasurementResolver<State, ID, Measurement> | undefined
  readonly #measureBatch: VirtualMeasurementBatchResolver<State, ID, Measurement> | undefined
  #itemMeasurementEnabled: boolean
  readonly #readViewport: VirtualViewportReader | undefined
  readonly #writeScroll: VirtualScrollWriter | undefined
  readonly #environment: VirtualizerEnvironment
  readonly #onPlanChange:
    | ((
      plan: VirtualLayoutPlan<ID>,
      connection: VirtualizerConnection<State, ID, Measurement, Mutation>,
    ) => void)
    | undefined
  readonly #onStateChange: ((state: State) => void) | undefined
  readonly #onError:
    | ((error: SectileError<VirtualErrorCode>) => void)
    | undefined
  readonly #geometryObserver: ResizeObserver
  readonly #itemObserver: ResizeObserver
  readonly #frameRegistrations = new Map<HTMLElement, object>()
  readonly #items = new Map<ID, ItemRegistration<ID>>()
  readonly #itemIDs = new Map<Element, ItemRegistration<ID>>()
  readonly #pendingEntries = new Map<Element, ResizeObserverEntry>()
  readonly #placementByID = new Map<ID, VirtualPlacement<ID>>()
  readonly #handleScroll: () => void
  readonly #handleResize: () => void
  #state: State
  #plan: VirtualLayoutPlan<ID>
  #overscan: number | Partial<VirtualInsets> | undefined
  #prefetch: VirtualQueryInput['prefetch']
  #viewportInsets: VirtualInsets
  #surfaceFrame: VirtualSurfaceFrame
  #physicalViewport: VirtualRect
  /**
   * The viewport the layout keeps while the surface has no box, as in a closed dialog. The page tells no size and no
   * scroll position then, and rows measured against nothing would move the reader. `scrolled` marks a position that
   * was set meanwhile and that the scrollport takes when it has a box again.
   */
  #held: { viewport: VirtualRect; scrolled: boolean } | null = null
  /** The items stand where their sizes put them. Until then an estimate put them there, and no change moves them. */
  #standing = false
  /** The owner changed the list, and the reader has not scrolled since. The surface tells it for a style that slides. */
  #rearranged = false
  #correction: ScrollCorrection<ID> | null = null
  #restoreAnchorStyle: (() => void) | undefined
  #scrollPaint: VirtualScrollPaint | undefined
  #scheduledFrame: number | null = null
  #scheduleGeneration = 0
  #dirty = 0
  #disconnected = false
  #scrollTarget: MeasuredScrollTarget<ID> | null = null

  public constructor(
    options: VirtualizerOptions<State, ID, Measurement, Mutation>,
  ) {
    const host = createScrollHost(options.scrollport, options.surface)
    this.#host = host
    this.#state = options.state
    this.#strategy = options.strategy
    this.#overscan = options.overscan
    this.#measure = options.measure
    this.#measureBatch = options.measureBatch
    this.#itemMeasurementEnabled = options.measureItems ?? true
    this.#readViewport = options.readViewport
    this.#writeScroll = options.writeScroll
    this.#environment = options.environment
      ?? browserEnvironment(host[0])
    this.#onPlanChange = options.onPlanChange
    this.#onStateChange = options.onStateChange
    this.#onError = options.onError
    this.#viewportInsets = normalizeViewportInsets(options.viewportInsets)
    this.#leftwardScroll = hasLeftwardScroll(host)
    this.#surfaceLeftward = this.#leftwardScroll
    this.#surfaceFrame = readHostSurfaceFrame(host, this.#viewportInsets)
    this.#physicalViewport = this.#readPhysicalViewport()
    if (!hostHasBox(host)) this.#held = { viewport: this.#physicalViewport, scrolled: false }
    this.#plan = unwrap(this.#query(
      this.#state,
      this.#overscan,
      this.#surfaceFrame,
      this.#physicalViewport,
    ))
    this.#handleScroll = (): void => {
      if (this.#disconnected) return
      this.#dirty |= 1
      this.#schedule()
    }
    this.#handleResize = this.#invalidateGeometry.bind(this)
    const geometryObserver = this.#environment.createResizeObserver((entries): void => {
      if (this.#disconnected) return
      for (const entry of entries) {
        if (
          entry.target === this.#host[2]
          || entry.target === this.#host[6]
          || this.#frameRegistrations.has(entry.target as HTMLElement)
        ) {
          this.#invalidateGeometry()
          return
        }
      }
    })
    this.#geometryObserver = geometryObserver
    try {
      this.#itemObserver = this.#environment.createResizeObserver((entries): void => {
        if (this.#disconnected || !this.#observesItems()) return
        for (const entry of entries) {
          if (this.#itemIDs.has(entry.target)) {
            this.#pendingEntries.set(entry.target, entry)
          }
        }
        if (this.#pendingEntries.size > 0) this.#schedule()
      })
    } catch (error) {
      geometryObserver.disconnect()
      throw error
    }
    try {
      this.#host[1].addEventListener('scroll', this.#handleScroll, {
        passive: true,
      })
      this.#host[3]?.addEventListener('resize', this.#handleResize)
      if (this.#host[2] !== null) {
        this.#geometryObserver.observe(this.#host[2])
      }
      this.#geometryObserver.observe(this.#host[6])
      this.#restoreAnchorStyle = suppressNativeAnchor(this.#host[6])
      if (this.#readViewport === undefined) this.#scrollPaint = connectVirtualScrollPaint(this.#host[2])
      this.#indexPlacements(this.#plan)
      this.#onPlanChange?.(this.#plan, this)
    } catch (error) {
      this.disconnect()
      throw error
    }
  }

  public getState(): State {
    return this.#state
  }

  public getPlan(): VirtualLayoutPlan<ID> {
    return this.#plan
  }

  public setState(state: State): DOMVirtualResult<VirtualLayoutPlan<ID>> {
    this.#requireConnected()
    if (
      Object.is(state, this.#state)
      && this.#dirty === 0
    ) return { ok: true, value: this.#plan }
    this.#cancelScheduled()
    const prepared = this.#prepareFrame(this.#viewportInsets)
    if (!prepared.ok) return prepared
    const finished = this.#finishFrame(
      prepared.value,
      state,
      !Object.is(state, this.#state),
      ZERO_POINT,
      this.#overscan,
      this.#viewportInsets,
      { forceQuery: true, replaceTarget: !Object.is(state, this.#state), rearranges: !Object.is(state, this.#state) },
    )
    // Sizes observed before the owner's state are still those of the elements, and the observer does not tell them again.
    if (this.#pendingEntries.size > 0) this.#schedule()
    return finished
  }

  public setOverscan(
    overscan?: number | Partial<VirtualInsets>,
  ): DOMVirtualResult<VirtualLayoutPlan<ID>> {
    this.#requireConnected()
    if (
      sameOverscan(this.#overscan, overscan)
      && this.#dirty === 0
    ) return { ok: true, value: this.#plan }
    this.#cancelScheduled()
    const prepared = this.#prepareFrame(this.#viewportInsets)
    if (!prepared.ok) return prepared
    const measured = this.#resolveMeasurements(prepared.value, this.#state, [], false)
    if (!measured.ok) return measured
    const state = measured.value?.state ?? this.#state
    const scrollDelta = measured.value?.scrollDelta ?? ZERO_POINT
    return this.#finishFrame(
      prepared.value,
      state,
      !Object.is(state, this.#state),
      scrollDelta,
      overscan,
      this.#viewportInsets,
      { forceQuery: true, measurementRepair: measured.value?.measurementRepair },
    )
  }

  public setViewportInsets(
    viewportInsets?: number | Partial<VirtualInsets>,
  ): DOMVirtualResult<VirtualLayoutPlan<ID>> {
    this.#requireConnected()
    const normalized = this.#tryVirtual(() =>
      normalizeViewportInsets(viewportInsets))
    if (!normalized.ok) return normalized
    if (
      sameInsets(this.#viewportInsets, normalized.value)
      && this.#dirty === 0
    ) return { ok: true, value: this.#plan }
    this.#cancelScheduled()
    const prepared = this.#prepareFrame(normalized.value)
    if (!prepared.ok) return prepared
    const measured = this.#resolveMeasurements(prepared.value, this.#state, [], false)
    if (!measured.ok) return measured
    const state = measured.value?.state ?? this.#state
    const scrollDelta = measured.value?.scrollDelta ?? ZERO_POINT
    return this.#finishFrame(
      prepared.value,
      state,
      !Object.is(state, this.#state),
      scrollDelta,
      this.#overscan,
      normalized.value,
      { forceQuery: true, measurementRepair: measured.value?.measurementRepair },
    )
  }

  public registerFrame(element: HTMLElement): () => void {
    this.#requireConnected()
    requireOwned(element, this.#host[0])
    if (element === this.#host[2] || element === this.#host[6]) {
      return (): void => {}
    }
    const token = {}
    const hadRegistration = this.#frameRegistrations.has(element)
    if (!hadRegistration) this.#geometryObserver.observe(element)
    this.#frameRegistrations.set(element, token)
    this.#invalidateGeometry()
    return (): void => {
      if (this.#frameRegistrations.get(element) !== token) return
      this.#frameRegistrations.delete(element)
      if (!this.#disconnected) {
        this.#geometryObserver.unobserve(element)
        this.#invalidateGeometry()
      }
    }
  }

  public registerItem(element: HTMLElement, id: ID): () => void {
    this.#requireConnected()
    requireOwned(element, this.#host[0])
    const token = {}
    const previousForID = this.#items.get(id)
    const previousForElement = this.#itemIDs.get(element)
    if (
      previousForID !== undefined
      && previousForID[1] !== element
    ) this.#removeItemRegistration(previousForID)
    if (
      previousForElement !== undefined
      && previousForElement[0] !== id
    ) this.#removeItemRegistration(previousForElement)
    const existing = this.#items.get(id)
    const registration: ItemRegistration<ID> = [id, element, token]
    this.#items.set(id, registration)
    this.#itemIDs.set(element, registration)
    if (this.#observesItems() && existing === undefined) {
      this.#itemObserver.observe(element)
    }
    return (): void => {
      if (this.#items.get(id)?.[2] !== token) return
      this.#removeItemRegistration(registration)
    }
  }

  public measure(
    measurements: readonly Measurement[],
  ): DOMVirtualResult<VirtualLayoutMutation<State>> {
    this.#requireConnected()
    this.#cancelScheduled()
    const prepared = this.#prepareFrame(this.#viewportInsets)
    if (!prepared.ok) return prepared
    const measured = this.#resolveMeasurements(
      prepared.value,
      this.#state,
      measurements,
      true,
    )
    if (!measured.ok) return measured
    if (measured.value === null) {
      throw new TypeError('measurement result')
    }
    const finished = this.#finishFrame(
      prepared.value,
      measured.value.state,
      !Object.is(measured.value.state, this.#state),
      measured.value.scrollDelta,
      this.#overscan,
      this.#viewportInsets,
      { measurementRepair: measured.value.measurementRepair },
    )
    if (!finished.ok) return finished
    return { ok: true, value: measured.value }
  }

  public mutate(
    mutation: Mutation,
    options?: VirtualizerMutationOptions,
  ): DOMVirtualResult<VirtualLayoutMutation<State>> {
    this.#requireConnected()
    if (options?.measureItems === undefined) this.#cancelScheduled()
    const prepared = this.#prepareFrame(this.#viewportInsets)
    if (!prepared.ok) return prepared
    const measured = options?.measureItems === undefined
      ? this.#resolveMeasurements(prepared.value, this.#state, [], false)
      : { ok: true as const, value: null }
    if (!measured.ok) return measured
    const measuredState = measured.value?.state ?? this.#state
    const measuredDelta = measured.value?.scrollDelta ?? ZERO_POINT
    const anchor = this.#selectAnchor(prepared.value)
    if (!anchor.ok) return anchor
    const mutated = this.#strategy.tryMutate(measuredState, {
      mutation,
      anchor: anchor.value,
    })
    if (!mutated.ok) return this.#report(mutated)
    const combined = this.#tryAddPoints(
      measuredDelta,
      mutated.value.scrollDelta,
    )
    if (!combined.ok) return combined
    const finished = this.#finishFrame(
      prepared.value,
      mutated.value.state,
      !Object.is(mutated.value.state, this.#state),
      combined.value,
      this.#overscan,
      this.#viewportInsets,
      { rearranges: true, measureItems: options?.measureItems, measurementRepair: measured.value?.measurementRepair, anchor: anchor.value === null ? null : mutated.value.anchor },
    )
    if (!finished.ok) return finished
    return mutated
  }

  public scrollTo(
    id: ID,
    alignment: VirtualScrollAlignment = 'nearest',
  ): DOMVirtualResult<VirtualPoint> {
    this.#requireConnected()
    this.#cancelScheduled()
    const prepared = this.#prepareFrame(this.#viewportInsets, true)
    if (!prepared.ok) return prepared
    const measured = this.#resolveMeasurements(prepared.value, this.#state, [], false)
    if (!measured.ok) return measured
    const state = measured.value?.state ?? this.#state
    const viewport = this.#tryVirtual(() =>
      toVirtualViewport(prepared.value[2], prepared.value[1]))
    if (!viewport.ok) return viewport
    const target = this.#strategy.tryScrollTarget(
      state,
      id,
      viewport.value,
      alignment,
    )
    if (!target.ok) return this.#report(target)
    const physicalTarget = this.#tryVirtual(() =>
      toScrollportPoint(target.value, prepared.value[1]))
    if (!physicalTarget.ok) return physicalTarget
    if (!Object.is(state, this.#state)) {
      const current = prepared.value[2]
      const candidate = this.#query(state, this.#overscan, prepared.value[1], current, measured.value?.measurementRepair)
      if (!candidate.ok) return candidate
      if (hasDifferentContentSize(candidate.value, this.#plan)) {
        this.#scrollTarget = { id, alignment, x: current.x, y: current.y }
        this.#correction = { anchor: null, target: physicalTarget.value, measurementRepair: measured.value?.measurementRepair }
        this.#publishFrame(state, true, this.#overscan, this.#viewportInsets, prepared.value[1], candidate.value, current)
        return { ok: true, value: { x: current.x, y: current.y } }
      }
    }
    const scrolled = this.#queryAfterScroll(
      state,
      this.#overscan,
      prepared.value[1],
      prepared.value[2],
      physicalTarget.value,
      measured.value?.measurementRepair,
    )
    if (!scrolled.ok) return scrolled
    const [plan, finalViewport] = scrolled.value
    this.#correction = null
    this.#scrollTarget = !this.#observesItems() ? null : {
      id, alignment, x: finalViewport.x, y: finalViewport.y,
    }
    this.#commitFrame(
      state,
      !Object.is(state, this.#state),
      this.#overscan,
      this.#viewportInsets,
      prepared.value[1],
      plan,
      finalViewport,
    )
    return {
      ok: true,
      value: Object.freeze({
        x: finalViewport.x,
        y: finalViewport.y,
      }),
    }
  }

  public refresh(): void {
    if (this.#disconnected) return
    this.#invalidateGeometry()
  }

  public settleSurface(): void {
    if (this.#disconnected || this.#correction === null) return
    this.#flushFrame(false, true)
    if (this.#correction === null && this.#dirty === 0) this.#cancelScheduled()
  }

  public refreshItemMeasurements(): void {
    if (this.#disconnected || !this.#observesItems()) return
    this.#pendingEntries.clear()
    for (const [, element] of this.#items.values()) {
      this.#itemObserver.unobserve(element)
      this.#itemObserver.observe(element)
    }
  }

  public flush(): DOMVirtualResult<VirtualLayoutPlan<ID>> {
    this.#requireConnected()
    this.#cancelScheduled()
    return this.#flushFrame(true)
  }

  public disconnect(): void {
    if (this.#disconnected) return
    this.#disconnected = true
    this.#correction = null
    this.#cancelScheduled()
    this.#host[1].removeEventListener('scroll', this.#handleScroll)
    this.#host[3]?.removeEventListener('resize', this.#handleResize)
    this.#geometryObserver.disconnect()
    this.#itemObserver.disconnect()
    this.#frameRegistrations.clear()
    this.#restoreAnchorStyle?.()
    this.#restoreAnchorStyle = undefined
    this.#tellRearranged(false)
    this.#scrollPaint?.disconnect()
    this.#scrollPaint = undefined
    this.#items.clear()
    this.#itemIDs.clear()
    this.#pendingEntries.clear()
    this.#placementByID.clear()
    this.#scrollTarget = null
    this.#prefetch = undefined
    this.#dirty = 0
  }

  #readPhysicalViewport(scrollLeft?: number): VirtualRect {
    if (this.#held !== null) return this.#held.viewport
    const readViewport = this.#readViewport
    if (readViewport !== undefined) {
      const { x, y, width, height } = readViewport(this.#host[1])
      return { x, y, width, height }
    }
    const scroll = this.#host[4]
    const viewport = this.#host[5]
    const x = scrollLeft ?? scroll.scrollLeft
    return {
      x: this.#leftwardScroll ? Math.min(0, x) : Math.max(0, x),
      y: Math.max(0, scroll.scrollTop),
      width: Math.max(0, viewport.clientWidth),
      height: Math.max(0, viewport.clientHeight),
    }
  }

  #writePhysicalScroll(point: VirtualPoint): void {
    if (this.#held !== null) {
      this.#held = { viewport: { ...this.#held.viewport, x: point.x, y: point.y }, scrolled: true }
      return
    }
    const writeScroll = this.#writeScroll
    if (writeScroll !== undefined) return writeScroll(this.#host[1], point);
    (this.#host[3] ?? this.#host[2])!.scrollTo({
      left: point.x,
      top: point.y,
      behavior: 'instant',
    })
  }

  /** Holds the viewport when the surface loses its box, and gives it back to the page when the surface has one again. */
  #followBox(): void {
    if (!hostHasBox(this.#host)) {
      this.#held ??= { viewport: this.#physicalViewport, scrolled: false }
      this.#standing = false
      return
    }
    const held = this.#held
    if (held === null) return
    this.#held = null
    this.#dirty |= 2
    // The sizes told so far are those of the width the rows had without a box. The plan of this frame gives them theirs.
    this.refreshItemMeasurements()
    if (held.scrolled) this.#writePhysicalScroll(clampHostScroll(this.#host, held.viewport, this.#leftwardScroll))
  }

  #invalidateGeometry(): void {
    if (this.#disconnected) return
    this.#dirty = 3
    this.#schedule()
  }

  #schedule(): void {
    if (this.#disconnected || this.#scheduledFrame !== null) return
    const generation = ++this.#scheduleGeneration
    this.#scheduledFrame = this.#environment.requestFrame((): void => {
      if (
        this.#disconnected
        || generation !== this.#scheduleGeneration
      ) return
      this.#scheduledFrame = null
      this.#flushFrame(false, true)
    })
  }

  #cancelScheduled(): void {
    if (this.#correction !== null) return
    this.#scheduleGeneration += 1
    if (this.#scheduledFrame === null) return
    this.#environment.cancelFrame(this.#scheduledFrame)
    this.#scheduledFrame = null
  }

  #flushFrame(forceQuery: boolean, settleCorrection = false): DOMVirtualResult<VirtualLayoutPlan<ID>> {
    const prepared = this.#prepareFrame(this.#viewportInsets)
    if (!prepared.ok) return prepared
    const stands = this.#held === null && (!this.#observesItems() || this.#pendingEntries.size > 0)
    const measured = this.#resolveMeasurements(prepared.value, this.#state, [], false)
    if (!measured.ok) return measured
    const state = measured.value?.state ?? this.#state
    const scrollDelta = measured.value?.scrollDelta ?? ZERO_POINT
    const finished = this.#finishFrame(
      prepared.value,
      state,
      !Object.is(state, this.#state),
      scrollDelta,
      this.#overscan,
      this.#viewportInsets,
      { forceQuery, settleCorrection, measurementRepair: measured.value?.measurementRepair },
    )
    // Only now: an owner answers the first plan with a state for the width it tells, and that places no item anew.
    if (stands) this.#standing = true
    return finished
  }

  #prepareFrame(
    viewportInsets: VirtualInsets,
    readDirection = false,
  ): DOMVirtualResult<FramePreparation<ID>> {
    return this.#tryVirtual(() => {
      // An owner can set a state in the update that hides the list, before the observer tells about the box.
      if ((this.#dirty & 2) !== 0 || this.#held !== null || this.#host[5].clientWidth === 0) this.#followBox()
      if (this.#held !== null) {
        const frame = sameInsets(this.#viewportInsets, viewportInsets)
          ? this.#surfaceFrame
          : createVirtualSurfaceFrame({ origin: this.#surfaceFrame.origin, viewportInsets })
        return [this.#surfaceFrame, frame, this.#held.viewport, false, {}] as const
      }
      const frameDirty = (this.#dirty & 2) !== 0
      const scrollLeft = this.#readViewport === undefined ? this.#host[4].scrollLeft : 0
      const signChanged = this.#leftwardScroll ? scrollLeft > 0 : scrollLeft < 0
      if (frameDirty || readDirection || signChanged) this.#leftwardScroll = hasLeftwardScroll(this.#host)
      const directionChanged = this.#surfaceLeftward !== this.#leftwardScroll
      const nextFrame = frameDirty || directionChanged
        ? readHostSurfaceFrame(this.#host, viewportInsets, this.#surfaceFrame)
        : sameInsets(this.#viewportInsets, viewportInsets)
          ? this.#surfaceFrame
          : createVirtualSurfaceFrame({
              origin: this.#surfaceFrame.origin,
              viewportInsets,
            })
      return [
        directionChanged ? nextFrame : this.#surfaceFrame,
        nextFrame,
        this.#readPhysicalViewport(scrollLeft),
        frameDirty || directionChanged,
        {},
      ] as const
    })
  }

  #resolveMeasurements(
    prepared: FramePreparation<ID>,
    state: State,
    explicit: readonly Measurement[],
    forceCall: boolean,
  ): DOMVirtualResult<VirtualLayoutMutation<State> | null> {
    // Without a box the observer tells that every element has no size. It tells the real ones with the box.
    const entries = this.#held === null ? [...this.#pendingEntries.values()] : []
    this.#pendingEntries.clear()
    let measurements: readonly Measurement[] = explicit
    if (this.#observesItems() && entries.length > 0) {
      const resolved: Measurement[] = [...explicit]
      const batch: Omit<VirtualMeasurementContext<State, ID>, 'state'>[] = []
      for (const entry of entries) {
        const registration = this.#itemIDs.get(entry.target)
        if (registration === undefined) continue
        const current = this.#items.get(registration[0])
        const placement = this.#placementByID.get(registration[0])
        if (
          current?.[2] !== registration[2]
          || placement === undefined
        ) continue
        const observation = { element: registration[1], entry, placement }
        if (this.#measureBatch !== undefined) {
          batch.push(observation)
          continue
        }
        const value = this.#measure!({ ...observation, state })
        if (value === null) continue
        if (Array.isArray(value)) {
          resolved.push(...(value as readonly Measurement[]))
        } else {
          resolved.push(value as Measurement)
        }
      }
      if (batch.length > 0) {
        for (const measurement of this.#measureBatch!(state, batch)) resolved.push(measurement)
      }
      measurements = resolved
    }
    if (measurements.length === 0 && !forceCall) {
      return { ok: true, value: null }
    }
    const anchor = this.#selectAnchor(prepared)
    if (!anchor.ok) return anchor
    const measured = this.#strategy.tryMeasure(state, {
      generation: this.#plan.generation,
      measurements,
      anchor: anchor.value,
    })
    return measured.ok ? measured : this.#report(measured)
  }

  #selectAnchor(prepared: FramePreparation<ID>): DOMVirtualResult<VirtualAnchor<ID> | null> {
    const selection = prepared[4]
    if (selection.anchor !== undefined) return { ok: true, value: selection.anchor }
    if (sameScrollPoint(this.#physicalViewport, prepared[2])) {
      selection.anchor = this.#correction?.none === true ? null : this.#correction?.anchor ?? this.#plan.anchor
    } else if (this.#strategy.tryAnchor !== undefined) {
      const viewport = this.#tryVirtual(() => toVirtualViewport(prepared[2], prepared[0]))
      if (!viewport.ok) return viewport
      const current = this.#strategy.tryAnchor(this.#state, viewport.value)
      if (!current.ok) return this.#report(current)
      selection.anchor = current.value
    } else {
      const current = this.#query(this.#state, undefined, prepared[0], prepared[2])
      if (!current.ok) return current
      selection.anchor = current.value.anchor
    }
    return { ok: true, value: selection.anchor }
  }

  #finishFrame(
    prepared: FramePreparation<ID>,
    state: State,
    stateChanged: boolean,
    scrollDelta: VirtualPoint,
    overscan: number | Partial<VirtualInsets> | undefined,
    viewportInsets: VirtualInsets,
    options: FinishFrameOptions,
  ): DOMVirtualResult<VirtualLayoutPlan<ID>> {
    const { forceQuery, replaceTarget, settleCorrection, measureItems } = options
    const physical = prepared[2]
    this.#tellRearranged(options.rearranges === true
      ? this.#standing
      : this.#rearranged && sameScrollPoint(this.#physicalViewport, physical))
    let pending = replaceTarget || !sameScrollPoint(this.#physicalViewport, physical)
      ? null
      : this.#correction
    const retainedTarget = this.#scrollTarget
    let target = replaceTarget ? null : retainedTarget
    let targetDelta: VirtualPoint | undefined
    if (target !== null) {
      if (prepared[2].x !== target.x || prepared[2].y !== target.y) {
        // Native movement supersedes the last imperative target, including focus scrolling.
        target = null
      } else {
        const viewport = this.#tryVirtual(() => toVirtualViewport(prepared[2], prepared[1]))
        if (!viewport.ok) return viewport
        const requested = this.#strategy.tryScrollTarget(state, target.id, viewport.value, target.alignment)
        if (!requested.ok) {
          if (requested.error.code !== 'virtual-layout-scroll-target-invalid') return this.#report(requested)
          target = null
        } else {
          const physical = this.#tryVirtual(() => toScrollportPoint(requested.value, prepared[1]))
          if (!physical.ok) return physical
          targetDelta = pointDelta(prepared[2], physical.value)
        }
      }
    }
    // A mutation that replaced the anchor measured its delta against the entry that survived, and later patches of
    // the same correction continue from that entry; the removed one no longer says anything about the pending target.
    // With no entry left to follow (the physical top end) the pending target ends, as in one replacement.
    const carried = options.anchor === undefined ? pending?.anchor : options.anchor as VirtualAnchor<ID> | null
    if (options.anchor === null) pending = null
    else if (pending !== null && carried != null && stateChanged) {
      const viewport = this.#tryVirtual(() => toVirtualViewport(physical, prepared[1]))
      if (!viewport.ok) return viewport
      const requested = this.#strategy.tryScrollTarget(state, carried.id, viewport.value)
      if (!requested.ok) {
        if (requested.error.code !== 'virtual-layout-scroll-target-invalid') return this.#report(requested)
        pending = null
      }
    }
    const previousRepair = pending?.measurementRepair
    const currentRepair = options.measurementRepair
    const measurementRepair = previousRepair === undefined ? currentRepair
      : currentRepair === undefined ? previousRepair : { ...previousRepair, ...currentRepair }
    const anchor = prepared[4].anchor === undefined ? this.#plan.anchor : prepared[4].anchor
    const frameDelta = targetDelta !== undefined || anchor === null
      ? { ok: true as const, value: ZERO_POINT }
      : this.#tryVirtual(() => surfaceFrameScrollDelta(prepared[0], prepared[1]))
    if (!frameDelta.ok) return frameDelta
    const combined = this.#tryAddPoints(targetDelta ?? scrollDelta, frameDelta.value)
    if (!combined.ok) return combined
    let plan: DOMVirtualResult<VirtualLayoutPlan<ID>>
    let settledViewport = physical
    let correction: ScrollCorrection<ID> | null = null
    let prefetch: VirtualQueryInput['prefetch']
    const destination = this.#tryAddPoints(
      targetDelta === undefined ? pending?.target ?? physical : physical,
      combined.value,
    )
    if (!destination.ok) return destination
    if (!sameScrollPoint(destination.value, physical)) {
      const candidate = stateChanged ? this.#query(state, overscan, prepared[1], physical, measurementRepair) : null
      if (candidate !== null && !candidate.ok) return candidate
      const sizeChanged = candidate !== null && hasDifferentContentSize(candidate.value, this.#plan)
      if (sizeChanged || (pending !== null && !settleCorrection)) {
        plan = candidate ?? this.#query(state, overscan, prepared[1], physical, measurementRepair)
        if (!plan.ok) return plan
        correction = { anchor: options.anchor === undefined ? pending?.anchor ?? anchor : carried ?? null, target: destination.value, measurementRepair }
      } else {
        const scrolled = this.#queryAfterScroll(state, overscan, prepared[1], physical, destination.value, measurementRepair)
        if (!scrolled.ok) {
          if (measureItems === undefined) this.#correction = null
          return scrolled
        }
        plan = { ok: true, value: scrolled.value[0] }
        settledViewport = scrolled.value[1]
      }
    } else {
      const viewport = this.#tryVirtual(() =>
        toVirtualViewport(prepared[2], prepared[1]))
      if (!viewport.ok) return viewport
      const shouldQuery = forceQuery
        || stateChanged
        || prepared[3]
        || !sameOverscan(this.#overscan, overscan)
        || !sameInsets(this.#viewportInsets, viewportInsets)
        || !sameRect(this.#plan.viewport, viewport.value)
      if (!shouldQuery) {
        if (target === null && this.#scrollTarget === retainedTarget) this.#scrollTarget = null
        this.#correction = null
        if (measureItems !== undefined) {
          this.#cancelScheduled()
          this.#configureItemMeasurements(measureItems)
        }
        this.#dirty = 0
        return { ok: true, value: this.#plan }
      }
      if (this.#strategy.supportsPrefetch === true && !replaceTarget && this.#surfaceFrame === prepared[1]
        && this.#plan.viewport.width === viewport.value.width && this.#plan.viewport.height === viewport.value.height
        && sameOverscan(this.#overscan, overscan)) {
        prefetch = sameScrollPoint(this.#physicalViewport, physical)
          ? this.#prefetch
          : (this.#dirty & 1) !== 0 ? scrollPrefetch(this.#plan.viewport, viewport.value, overscan) : undefined
      }
      plan = this.#strategy.tryQuery(state, {
        viewport: viewport.value,
        ...(overscan === undefined ? {} : { overscan }),
        ...(prefetch === undefined ? {} : { prefetch }),
        ...(measurementRepair === undefined ? {} : { measurementRepair }),
      })
      if (!plan.ok) return this.#report(plan)
    }
    if (target !== null && this.#scrollTarget === target) {
      target.x = settledViewport.x
      target.y = settledViewport.y
    } else if (this.#scrollTarget === retainedTarget) {
      this.#scrollTarget = null
    }
    this.#correction = options.anchor === null
      ? { anchor: null, target: correction?.target ?? settledViewport, measurementRepair, none: true }
      : correction
    if (measureItems !== undefined) {
      this.#cancelScheduled()
      this.#configureItemMeasurements(measureItems)
    }
    if (this.#scrollPaint !== undefined && (this.#dirty & 1) !== 0 && plan.value.placements.length > 0
      && !sameScrollPoint(this.#physicalViewport, physical) && isScrollJump(this.#plan.viewport, plan.value.viewport)
      && !rectContainsRect(this.#plan.renderBounds, plan.value.viewport)) {
      this.#scrollPaint.jump()
    }
    this.#publishFrame(
      state,
      stateChanged,
      overscan,
      viewportInsets,
      prepared[1],
      plan.value,
      settledViewport,
      prefetch,
    )
    return plan
  }

  #tellRearranged(rearranged: boolean): void {
    if (this.#rearranged === rearranged) return
    this.#rearranged = rearranged
    this.#host[6].toggleAttribute?.('data-virtual-rearranged', rearranged)
  }

  #publishFrame(
    state: State,
    stateChanged: boolean,
    overscan: number | Partial<VirtualInsets> | undefined,
    insets: VirtualInsets,
    frame: VirtualSurfaceFrame,
    plan: VirtualLayoutPlan<ID>,
    physical: VirtualRect,
    prefetch?: VirtualQueryInput['prefetch'],
  ): void {
    try {
      this.#commitFrame(state, stateChanged, overscan, insets, frame, plan, physical, prefetch)
    } finally {
      if (this.#correction !== null) this.#schedule()
    }
  }

  #queryAfterScroll(
    state: State,
    overscan: number | Partial<VirtualInsets> | undefined,
    frame: VirtualSurfaceFrame,
    previousViewport: VirtualRect,
    target: VirtualPoint,
    measurementRepair?: VirtualMeasurementRepair,
  ): DOMVirtualResult<readonly [VirtualLayoutPlan<ID>, VirtualRect]> {
    const previousX = previousViewport.x
    const previousY = previousViewport.y
    const queried = this.#tryVirtual(() => {
      let accepted = false
      try {
        this.#writePhysicalScroll(this.#held === null ? clampHostScroll(this.#host, target, this.#leftwardScroll) : target)
        const viewport = this.#readPhysicalViewport()
        const plan = this.#strategy.tryQuery(state, {
          viewport: toVirtualViewport(viewport, frame),
          ...(overscan === undefined ? {} : { overscan }),
          ...(measurementRepair === undefined ? {} : { measurementRepair }),
        })
        if (!plan.ok) return plan
        accepted = true
        return { ok: true as const, value: [plan.value, viewport] as const }
      } finally {
        // Restore through the same coordinate model before any failure is reported.
        if (!accepted) {
          this.#writePhysicalScroll(Object.freeze({ x: previousX, y: previousY }))
        }
      }
    })
    return queried.ok ? this.#report(queried.value) : queried
  }

  #commitFrame(
    state: State,
    stateChanged: boolean,
    overscan: number | Partial<VirtualInsets> | undefined,
    viewportInsets: VirtualInsets,
    surfaceFrame: VirtualSurfaceFrame,
    plan: VirtualLayoutPlan<ID>,
    physical: VirtualRect,
    prefetch?: VirtualQueryInput['prefetch'],
  ): void {
    this.#state = state
    this.#overscan = overscan
    this.#prefetch = prefetch
    this.#viewportInsets = viewportInsets
    this.#surfaceFrame = surfaceFrame
    this.#surfaceLeftward = this.#leftwardScroll
    this.#dirty = 0
    this.#plan = plan
    this.#physicalViewport = physical
    this.#indexPlacements(plan)
    if (stateChanged) this.#onStateChange?.(state)
    if (!this.#disconnected && this.#plan === plan) this.#onPlanChange?.(plan, this)
  }

  #query(
    state: State,
    overscan: number | Partial<VirtualInsets> | undefined,
    frame: VirtualSurfaceFrame,
    scrollportViewport: VirtualRect,
    measurementRepair?: VirtualMeasurementRepair,
  ): DOMVirtualResult<VirtualLayoutPlan<ID>> {
    const viewport = this.#tryVirtual(() =>
      toVirtualViewport(scrollportViewport, frame))
    if (!viewport.ok) return viewport
    const plan = this.#strategy.tryQuery(state, {
      viewport: viewport.value,
      ...(overscan === undefined ? {} : { overscan }),
      ...(measurementRepair === undefined ? {} : { measurementRepair }),
    })
    return plan.ok ? plan : this.#report(plan)
  }

  #indexPlacements(plan: VirtualLayoutPlan<ID>): void {
    this.#placementByID.clear()
    for (const placement of plan.placements) {
      this.#placementByID.set(placement.id, placement)
    }
  }

  #removeItemRegistration(registration: ItemRegistration<ID>): void {
    if (this.#items.get(registration[0])?.[2] === registration[2]) {
      this.#items.delete(registration[0])
    }
    if (this.#itemIDs.get(registration[1])?.[2] === registration[2]) {
      this.#itemIDs.delete(registration[1])
    }
    this.#pendingEntries.delete(registration[1])
    if (!this.#disconnected && this.#observesItems()) {
      this.#itemObserver.unobserve(registration[1])
    }
  }

  #observesItems(): boolean {
    return this.#itemMeasurementEnabled && (this.#measure !== undefined || this.#measureBatch !== undefined)
  }

  #configureItemMeasurements(enabled: boolean): void {
    this.#pendingEntries.clear()
    const wasObserving = this.#observesItems()
    this.#itemMeasurementEnabled = enabled
    const observing = this.#observesItems()
    if (observing === wasObserving) return
    for (const [, element] of this.#items.values()) {
      if (observing) this.#itemObserver.observe(element)
      else this.#itemObserver.unobserve(element)
    }
  }

  #tryAddPoints(
    left: VirtualPoint,
    right: VirtualPoint,
  ): DOMVirtualResult<VirtualPoint> {
    const x = left.x + right.x
    const y = left.y + right.y
    if (!Number.isFinite(x) || !Number.isFinite(y)) {
      return this.#report({
        ok: false,
        error: {
          class: 'construction',
          code: 'virtual-layout-geometry-invalid',
          message: 'Scroll correction must be finite.',
          details: { left, right },
        },
      })
    }
    return { ok: true, value: { x, y } }
  }

  #tryVirtual<T>(operation: () => T): DOMVirtualResult<T> {
    try {
      return { ok: true, value: operation() }
    } catch (error) {
      if (!(error instanceof SectileResultError)) throw error
      const failure: SectileError<VirtualErrorCode> = {
        class: error.class,
        code: error.code as VirtualErrorCode,
        message: error.message,
        ...(error.details === undefined ? {} : { details: error.details }),
      }
      return this.#report({ ok: false, error: failure })
    }
  }

  #report<T>(result: DOMVirtualResult<T>): DOMVirtualResult<T> {
    if (!result.ok) this.#onError?.(result.error)
    return result
  }

  #requireConnected(): void {
    if (this.#disconnected) {
      throw new TypeError('disconnected')
    }
  }
}

function sameScrollPoint(left: VirtualPoint, right: VirtualPoint): boolean {
  return left.x === right.x && left.y === right.y
}

function hasDifferentContentSize<ID extends StableID>(left: VirtualLayoutPlan<ID>, right: VirtualLayoutPlan<ID>): boolean {
  return left.contentSize.width !== right.contentSize.width || left.contentSize.height !== right.contentSize.height
}

function suppressNativeAnchor(surface: HTMLElement): (() => void) | undefined {
  const style = surface.style
  if (style?.setProperty === undefined || style.getPropertyValue === undefined) return undefined
  const property = 'overflow-anchor'
  const previous = style.getPropertyValue(property)
  const priority = style.getPropertyPriority?.(property) ?? ''
  style.setProperty(property, 'none', 'important')
  return (): void => {
    if (style.getPropertyValue(property) !== 'none' || style.getPropertyPriority(property) !== 'important') return
    if (previous === '') style.removeProperty(property)
    else style.setProperty(property, previous, priority)
  }
}
