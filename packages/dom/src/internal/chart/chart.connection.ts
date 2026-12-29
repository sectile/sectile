import type { Result, StableID } from '@sectile/core'
import { SectileResultError } from '@sectile/core/result'
import { chartSelectionContains, type ChartCommand, type ChartSelection } from '@sectile/chart/interaction'
import type { ChartController } from '@sectile/chart/controller'
import type { ChartFrame } from '@sectile/chart/frame'
import type { ChartProjection, ChartViewport } from '@sectile/chart/projection'
import { hitTestChartProjection } from '@sectile/chart/query'
import type {
  DOMChartLifecycleDiagnostics,
  DOMChartNavigation,
  DOMChartPointerNavigation,
  ChartRenderer,
  ChartRenderStyle,
  ChartRendererDiagnostics,
  DOMChartConnection,
  DOMChartFeature,
  DOMChartOptions,
  DOMChartOverlayOptions,
  NormalizedDOMChartNavigation,
  NormalizedChartRenderPolicy,
} from './chart.contracts.js'
import { domChartAbilities, tryReadDOMChartNavigation, type DOMChartAbilities } from './chart-features.js'
import type { ChartNavigationAdapter } from './chart.navigation.js'
import { ChartMotionPlayer } from './motion-player.js'
import { ChartOverlay } from './overlay.js'
import { invalidRenderer } from './chart.result.js'
import { stableIDElementToken } from '../../identity.js'
import { clientScale } from '../client-scale.js'

let connectionID = 0

type ChartWindow = Window & typeof globalThis

/** The canvas in the layout of the root. A transform, such as that of a dialog that opens, changes none of its sizes. */
interface ChartElementGeometry {
  readonly width: number
  readonly height: number
  readonly left: number
  readonly top: number
  /** Where the canvas is on the screen, and how much a transform scales it there. */
  readonly canvasRect: DOMRect
  readonly scaleX: number
  readonly scaleY: number
}

interface ChartProjectionBasis<ID extends StableID> {
  readonly model: ReturnType<ChartController<ID>['getModel']>
  readonly definition: ReturnType<ChartController<ID>['getDefinition']> | undefined
  readonly view: ReturnType<ChartController<ID>['getSnapshot']>['state']['view']
}

/** What a chart connects with once its options are checked. */
interface DOMChartSetup<ID extends StableID> {
  readonly renderer: ChartRenderer
  readonly ownsRenderer: boolean
  readonly policy: NormalizedChartRenderPolicy
  readonly accessibilityLimit: number
  readonly view: ChartWindow
  readonly abilities: DOMChartAbilities
  readonly navigation: NormalizedDOMChartNavigation<ID> | null
  readonly overlay: Required<DOMChartOverlayOptions>
}

export class DOMChart<ID extends StableID> implements DOMChartConnection<ID> {
  public readonly controller: ChartController<ID>
  readonly #options: DOMChartOptions<ID>
  readonly #renderer: ChartRenderer
  readonly #ownsRenderer: boolean
  readonly #policy: NormalizedChartRenderPolicy
  readonly #view: ChartWindow
  readonly #accessibilityLimit: number
  readonly #prefix = `sectile-chart-${++connectionID}`
  readonly #list: HTMLDivElement
  readonly #live: HTMLDivElement
  readonly #overlay: ChartOverlay<ID>
  #navigation: ChartNavigationAdapter<ID> | null = null
  readonly #player: ChartMotionPlayer<ID> | undefined
  readonly #nodes = new Map<ID, HTMLElement>()
  readonly #rootAttributes: AttributeSnapshot
  readonly #canvasAttributes: AttributeSnapshot
  readonly #unsubscribe: () => void
  readonly #resizeObserver: ResizeObserver | null
  /** The size of the canvas that the observer told last, which no transform changes. */
  #layoutSize: Readonly<Pick<DOMRectReadOnly, 'width' | 'height'>> | null = null
  #viewport: ChartViewport = { width: 1, height: 1, devicePixelRatio: 1 }
  #projection: ChartProjection<ID> | null = null
  #projectionBasis: ChartProjectionBasis<ID> | null = null
  #paintPending = false
  #accessibilityModel: ChartProjectionBasis<ID>['model'] | null = null
  #accessibilityStart = 0
  #accessibilityCount = 0
  #accessibilityPending = false
  #accessibilityActive: ID | null = null
  #accessibilityCursor: ID | null = null
  #accessibilitySelection: ChartSelection<ID> | null = null
  #cursorDescription: string | null = null
  #describedToken: string | null = null
  #describedOption: HTMLElement | null = null
  #frame = 0
  /** Whether the next frame reads the chart again. Otherwise it only draws the next picture of a motion. */
  #refreshPending = false
  #renderScale: number
  #pendingPointer: { readonly clientX: number; readonly clientY: number } | null = null
  #active = true
  #handlingPointer = false

  public constructor(
    options: DOMChartOptions<ID>,
    { renderer, ownsRenderer, policy, accessibilityLimit, view, abilities, navigation, overlay }: DOMChartSetup<ID>,
  ) {
    const cleanup: Array<() => void> = []
    this.#options = options
    this.controller = options.controller
    this.#renderer = renderer
    this.#ownsRenderer = ownsRenderer
    this.#policy = policy
    this.#accessibilityLimit = accessibilityLimit
    this.#view = view
    this.#renderScale = policy.maximumRenderScale
    this.#player = options.motion === undefined ? undefined : new ChartMotionPlayer(options.motion, options.controller, view)
    try {
      this.#rootAttributes = snapshotAttributes(options.root, ['role', 'tabindex', 'aria-label'])
      this.#canvasAttributes = snapshotAttributes(options.canvas, ['aria-hidden'])
      cleanup.push(() => {
        restoreAttributes(options.root, this.#rootAttributes)
        restoreAttributes(options.canvas, this.#canvasAttributes)
      })
      options.root.setAttribute('role', 'region')
      options.root.setAttribute('tabindex', '0')
      options.canvas.setAttribute('aria-hidden', 'true')
      this.#list = createAssistiveContainer(options.root.ownerDocument, `${this.#prefix}-data`, 'listbox')
      this.setAccessibilityLabel(options.accessibilityLabel)
      this.#live = createAssistiveContainer(options.root.ownerDocument, `${this.#prefix}-live`, 'status')
      this.#live.setAttribute('aria-live', 'polite')
      cleanup.push(() => { this.#list.remove(); this.#live.remove() })
      options.root.append(this.#list, this.#live)
      this.#overlay = new ChartOverlay(options.root, overlay, abilities.Guides)
      cleanup.push(() => this.#overlay.disconnect())
      if (abilities.navigation !== null && navigation !== null) this.#connectNavigation(abilities.navigation, navigation)
      cleanup.push(() => this.#navigation?.disconnect())
      this.#unsubscribe = this.controller.subscribeCommands(this.#handleCommand)
      if (typeof this.#unsubscribe !== 'function') throw new TypeError('Chart controller subscription must return an unsubscribe function.')
      cleanup.push(() => this.#unsubscribe())
      cleanup.push(() => options.canvas.removeEventListener('pointermove', this.#handlePointerMove))
      options.canvas.addEventListener('pointermove', this.#handlePointerMove)
      cleanup.push(() => options.canvas.removeEventListener('pointerleave', this.#handlePointerLeave))
      options.canvas.addEventListener('pointerleave', this.#handlePointerLeave)
      cleanup.push(() => options.canvas.removeEventListener('click', this.#handleClick))
      options.canvas.addEventListener('click', this.#handleClick)
      cleanup.push(() => options.root.removeEventListener('keydown', this.#handleKeyDown))
      options.root.addEventListener('keydown', this.#handleKeyDown)
      if (typeof view.ResizeObserver === 'function') {
        const observer = new view.ResizeObserver(this.#handleResize)
        this.#resizeObserver = observer
        cleanup.push(() => observer.disconnect())
        observer.observe(options.root)
        observer.observe(options.canvas)
      } else this.#resizeObserver = null
      cleanup.push(() => {
        if (this.#frame !== 0) view.cancelAnimationFrame(this.#frame)
        this.#frame = 0
      })
      cleanup.push(() => { if (this.#describedToken !== null) removeDescription(options.root, this.#describedToken) })
      const described = this.setCursorDescription(options.cursorDescription)
      if (!described.ok) throw new SectileResultError(described.error)
      this.refresh()
    } catch (error) {
      this.#active = false
      for (let index = cleanup.length - 1; index >= 0; index -= 1) {
        try { cleanup[index]?.() }
        catch { /* Continue rolling back the remaining owned resources. */ }
      }
      throw error
    }
  }

  public getViewport(): ChartViewport { return this.#viewport }
  public getProjection(): ChartProjection<ID> | null { return this.#projection }
  public getPointerNavigation(): DOMChartPointerNavigation<ID> | null { return this.#navigation?.getPointerNavigation() ?? null }
  public getRendererDiagnostics(): ChartRendererDiagnostics | null { return this.#renderer.getDiagnostics() }
  public getLifecycleDiagnostics(): DOMChartLifecycleDiagnostics {
    if (!this.#active) return Object.freeze({ listeners: 0, observers: 0, frames: 0, timers: 0, subscriptions: 0, overlayNodes: 0 })
    const navigation = this.#navigation?.diagnostics()
    return Object.freeze({
      listeners: 4 + (navigation?.listeners ?? 0),
      observers: this.#resizeObserver === null ? 0 : 1,
      frames: this.#frame === 0 ? 0 : 1,
      timers: navigation?.timers ?? 0,
      subscriptions: 1,
      overlayNodes: 1,
    })
  }
  public setAccessibilityLabel(label?: string): void {
    if (!this.#active) return
    const name = label ?? 'Chart'
    this.#options.root.setAttribute('aria-label', name)
    this.#list.setAttribute('aria-label', name)
  }
  public setNavigation(
    navigation?: DOMChartNavigation<ID>, options: { readonly features?: readonly DOMChartFeature[] } = {},
  ): Result<void> {
    if (this.#navigation !== null) return this.#navigation.setNavigation(navigation)
    const abilities = domChartAbilities(options.features ?? [])
    if (abilities === null) return invalidRenderer('DOM Chart features must be an array of DOM Chart features.')
    const read = tryReadDOMChartNavigation(abilities.navigation, navigation)
    if (!read.ok) return read
    if (this.#active && abilities.navigation !== null && read.value !== null) {
      this.#connectNavigation(abilities.navigation, read.value).refreshCapabilities(this.#projection)
    }
    return { ok: true, value: undefined }
  }

  #connectNavigation(
    { Adapter }: NonNullable<DOMChartAbilities['navigation']>, navigation: NormalizedDOMChartNavigation<ID>,
  ): ChartNavigationAdapter<ID> {
    const { root, canvas } = this.#options
    return this.#navigation = new Adapter(root, canvas, this.controller, this.#view, navigation, () => this.#projection, (value) => {
      if (value !== null) this.#pendingPointer = null
      this.#options.onPointerNavigationChange?.(value)
    })
  }

  public setCursorDescription(elementID?: string): Result<void> {
    if (elementID !== undefined && (typeof elementID !== 'string' || !/^\S+$/u.test(elementID))) {
      return invalidRenderer('Chart cursor description must be one element ID.')
    }
    if (!this.#active) return { ok: true, value: undefined }
    this.#cursorDescription = elementID ?? null
    this.#describeCursor()
    return { ok: true, value: undefined }
  }

  /** Keep the description on the root and on the option for the current cursor, and nowhere else. */
  #describeCursor(): void {
    const token = this.#cursorDescription
    const cursor = this.#accessibilityCursor
    const option = token === null || cursor === null ? null : this.#nodes.get(cursor) ?? null
    if (this.#describedToken !== token) {
      if (this.#describedToken !== null) removeDescription(this.#options.root, this.#describedToken)
      if (token !== null) addDescription(this.#options.root, token)
    }
    if (this.#describedOption !== option || this.#describedToken !== token) {
      if (this.#describedOption !== null && this.#describedToken !== null) removeDescription(this.#describedOption, this.#describedToken)
      if (option !== null && token !== null) addDescription(option, token)
    }
    this.#describedOption = option
    this.#describedToken = token
  }

  public setRenderStyle(style: ChartRenderStyle): Result<boolean> {
    if (!this.#active) return invalidRenderer('DOM Chart is disconnected.')
    try {
      const setter = this.#renderer.setStyle
      if (!setter) return invalidRenderer('Chart renderer does not support style updates.')
      const result = setter.call(this.#renderer, style); if (!result.ok) return result
      this.#paintPending ||= result.value
      if (this.#paintPending && this.#projection !== null) {
        this.#renderer.render(this.#player?.frame(this.#projection) ?? this.#projection)
        this.#paintPending = false
      }
      return result
    } catch { return invalidRenderer('Chart renderer style update failed.') }
  }

  public refresh(): void {
    if (!this.#active) return
    if (this.#frame !== 0) {
      this.#view.cancelAnimationFrame(this.#frame)
      this.#frame = 0
    }
    this.#refresh(this.#readGeometry(), true, true)
  }

  #refresh(geometry: ChartElementGeometry, explicit: boolean, refreshLabels = false): void {
    this.#refreshPending = false
    const ratio = Math.max(0.25, Math.min(8, this.#view.devicePixelRatio || 1)) * this.#renderScale
    const { width, height } = geometry
    // A chart without a box, such as one in a dialog that is still closed, is drawn when it gets one.
    if (width === 0 || height === 0) {
      this.#paintPending ||= !this.#ownsRenderer && explicit
      this.#refreshAccessibility(undefined, refreshLabels)
      return
    }
    this.#viewport = Object.freeze({ width, height, devicePixelRatio: ratio })
    const startedAt = this.#view.performance.now()
    const basis = this.#readProjectionBasis()
    const projected = this.controller.project({
      viewport: this.#viewport,
      ...(this.#policy.maximumRepresentatives === undefined ? {} : {
        maximumRepresentatives: this.#policy.maximumRepresentatives,
      }),
    })
    if (!projected.ok) {
      if (this.#projection === null || this.#options.onProjectionError === undefined) {
        throw new SectileResultError(projected.error)
      }
      if (this.#player?.moving) this.#requestFrame()
      this.#options.onProjectionError(projected.error)
      return
    }
    const previous = this.#projection
    this.#projection = projected.value
    this.#projectionBasis = basis
    let failure: readonly [unknown] | undefined
    const pointer = this.#pendingPointer
    this.#pendingPointer = null
    if (pointer !== null && this.getPointerNavigation() === null) {
      this.#handlingPointer = true
      try {
        this.controller.dispatch({ type: 'pointer-candidate', id: hitAt(projected.value, geometry, pointer.clientX, pointer.clientY) })
      } catch (error) { failure ??= [error] }
      finally { this.#handlingPointer = false }
    }
    if (!this.#active) {
      if (failure !== undefined) throw failure[0]
      return
    }
    this.#paintPending ||= previous !== projected.value || (!this.#ownsRenderer && explicit) || this.#player?.moving === true
    let frame: ChartFrame = projected.value
    try {
      this.#player?.follow(previous, projected.value, this.getPointerNavigation() !== null)
      frame = this.#player?.frame(projected.value) ?? projected.value
      if (this.#player?.moving) this.#requestFrame()
    } catch (error) { failure ??= [error] }
    try {
      const canvas = this.#options.canvas
      const pixelWidth = Math.max(1, Math.round(width * ratio))
      const pixelHeight = Math.max(1, Math.round(height * ratio))
      if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
        this.#paintPending = true
        if (canvas.width !== pixelWidth) canvas.width = pixelWidth
        if (canvas.height !== pixelHeight) canvas.height = pixelHeight
      }
      if (this.#paintPending) {
        this.#renderer.render(frame)
        this.#paintPending = false
      }
    } catch (error) { failure ??= [error] }
    try {
      this.#overlay.synchronizeViewport(geometry)
      this.#overlay.render(projected.value, this.controller.getSnapshot().state, frame)
    } catch (error) { failure ??= [error] }
    try { this.#navigation?.refreshCapabilities(projected.value) }
    catch (error) { failure ??= [error] }
    try { this.#refreshAccessibility(undefined, refreshLabels) }
    catch (error) { failure ??= [error] }
    try {
      const elapsed = this.#view.performance.now() - startedAt
      // Another scale is another viewport, which a motion cannot cross. It waits for the end.
      if (this.#policy.type === 'adaptive' && !this.#player?.moving && this.#adaptScale(elapsed)) this.#schedule()
    } catch (error) { failure ??= [error] }
    try { this.#options.onProjectionChange?.(projected.value) }
    catch (error) { failure ??= [error] }
    if (failure !== undefined) throw failure[0]
  }

  public flush(): void {
    if (!this.#active) return
    if (this.#frame !== 0) { this.#view.cancelAnimationFrame(this.#frame); this.#frame = 0 }
    let failure: readonly [unknown] | undefined
    try { this.#refresh(this.#readGeometry(), true) }
    catch (error) { failure ??= [error] }
    if (this.#player?.moving) {
      if (this.#frame !== 0 && !this.#refreshPending) { this.#view.cancelAnimationFrame(this.#frame); this.#frame = 0 }
      this.#player.stop()
      try { this.#playFrame() }
      catch (error) { failure ??= [error] }
    }
    try { this.#renderer.flush() }
    catch (error) { failure ??= [error] }
    if (failure !== undefined) throw failure[0]
  }

  public disconnect(): void {
    if (!this.#active) return
    this.#active = false
    if (this.#frame !== 0) this.#view.cancelAnimationFrame(this.#frame)
    this.#frame = 0
    this.#player?.stop()
    this.#pendingPointer = null
    this.#resizeObserver?.disconnect()
    this.#unsubscribe()
    let failure: readonly [unknown] | undefined
    try { this.#navigation?.disconnect() }
    catch (error) { failure = [error] }
    this.#options.canvas.removeEventListener('pointermove', this.#handlePointerMove)
    this.#options.canvas.removeEventListener('pointerleave', this.#handlePointerLeave)
    this.#options.canvas.removeEventListener('click', this.#handleClick)
    this.#options.root.removeEventListener('keydown', this.#handleKeyDown)
    if (this.#ownsRenderer) this.#renderer.disconnect()
    if (this.#describedToken !== null) removeDescription(this.#options.root, this.#describedToken)
    this.#describedOption = null
    this.#describedToken = null
    this.#nodes.clear()
    this.#accessibilityModel = null
    this.#accessibilitySelection = null
    this.#projection = null
    this.#projectionBasis = null
    this.#list.remove()
    this.#live.remove()
    this.#overlay.disconnect()
    restoreAttributes(this.#options.root, this.#rootAttributes)
    restoreAttributes(this.#options.canvas, this.#canvasAttributes)
    if (failure !== undefined) throw failure[0]
  }

  readonly #handleCommand = (command: ChartCommand<ID>): void => {
    if (!this.#active) return
    this.#player?.observe(command)
    let failure: readonly [unknown] | undefined
    if (command.type === 'render-requested') {
      try { if (!this.#handlingPointer || command.generation !== this.#projection?.generation) this.#schedule() }
      catch (error) { failure ??= [error] }
    } else if (command.type === 'focus-datum' && this.#accessibilityLimit !== 0) {
      try { this.#refreshAccessibility(command.id) }
      catch (error) { failure ??= [error] }
      try { this.#nodes.get(command.id)?.focus({ preventScroll: true }) }
      catch (error) { failure ??= [error] }
    } else if (command.type === 'announce-datum') {
      try { this.#live.textContent = this.#label(command.id, this.controller.getModel().indexOf(command.id)) }
      catch (error) { failure ??= [error] }
    } else if (command.type === 'view-phase' && command.phase === 'settled') {
      try { this.#announceView(command.axisID) }
      catch (error) { failure ??= [error] }
    }
    try { this.#options.onCommand?.(command) }
    catch (error) { failure ??= [error] }
    if (failure !== undefined) throw failure[0]
  }

  readonly #handleResize = (entries: readonly ResizeObserverEntry[]): void => {
    if (!this.#active) return
    for (const { target, contentRect } of entries) if (target === this.#options.canvas) this.#layoutSize = contentRect
    this.#schedule()
    this.#overlay.synchronizeViewport(this.#readGeometry())
  }
  readonly #handlePointerMove = (event: PointerEvent): void => {
    if (this.getPointerNavigation() !== null) return
    this.#pendingPointer = Object.freeze({ clientX: event.clientX, clientY: event.clientY })
    this.#schedule()
  }
  readonly #handlePointerLeave = (): void => {
    this.#pendingPointer = null
    if (this.getPointerNavigation() !== null) return
    this.controller.dispatch({ type: 'pointer-candidate', id: null })
  }
  readonly #handleClick = (event: MouseEvent): void => {
    if (this.#navigation?.consumeClick(event)) return
    const hit = this.#hitAt(event.clientX, event.clientY)
    if (hit === null) return
    let failure: readonly [unknown] | undefined
    try { this.controller.dispatch({ type: 'set-selection', selection: { type: 'points', ids: [hit] } }) }
    catch (error) { failure ??= [error] }
    try { this.controller.dispatch({ type: 'set-cursor', id: hit }) }
    catch (error) { failure ??= [error] }
    if (failure !== undefined) throw failure[0]
  }
  readonly #handleKeyDown = (event: KeyboardEvent): void => {
    if (this.#navigation?.handleKeyDown(event)) return
    if (this.#accessibilityLimit === 0 || event.ctrlKey || event.metaKey || event.altKey) return
    const direction = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 'next'
      : event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? 'previous'
        : event.key === 'Home' ? 'first' : event.key === 'End' ? 'last' : null
    if (direction !== null) {
      event.preventDefault()
      this.controller.dispatch({ type: 'move-focus', direction })
    }
  }

  #schedule(): void {
    this.#refreshPending = true
    this.#requestFrame()
  }

  #requestFrame(): void {
    if (!this.#active || this.#frame !== 0) return
    this.#frame = this.#view.requestAnimationFrame(this.#runFrame)
  }

  readonly #runFrame = (): void => {
    if (!this.#active) return
    this.#frame = 0
    if (this.#refreshPending) this.#refresh(this.#readGeometry(), false)
    else this.#playFrame()
  }

  /** Draws the next picture of a motion without reading the chart or the page again. */
  #playFrame(): void {
    const projection = this.#projection
    if (projection === null || this.#player === undefined) return
    let failure: readonly [unknown] | undefined
    const startedAt = this.#view.performance.now()
    const frame = this.#player.frame(projection)
    try {
      this.#renderer.render(frame)
      this.#paintPending = false
    } catch (error) {
      failure = [error]
      this.#paintPending = true
      this.#player.stop()
    }
    try { this.#overlay.render(projection, this.controller.getSnapshot().state, frame) }
    catch (error) { failure ??= [error] }
    if (this.#player.moving) this.#requestFrame()
    else if (this.#policy.type === 'adaptive' && failure === undefined
      && this.#adaptScale(this.#view.performance.now() - startedAt)) this.#schedule()
    if (failure !== undefined) throw failure[0]
  }

  #hitAt(clientX: number, clientY: number): ID | null {
    let projection = this.#projection
    if (projection === null) return null
    let geometry = this.#readGeometry()
    if (!this.#matchesProjection(projection, geometry)) {
      if (this.#frame !== 0) { this.#view.cancelAnimationFrame(this.#frame); this.#frame = 0 }
      this.#refresh(geometry, true)
      projection = this.#projection
      if (projection === null) return null
      geometry = this.#readGeometry()
      if (!this.#matchesProjection(projection, geometry)) return null
    }
    return hitAt(projection, geometry, clientX, clientY)
  }

  #readProjectionBasis(): ChartProjectionBasis<ID> {
    return { model: this.controller.getModel(), definition: this.controller.getDefinition?.(), view: this.controller.getSnapshot().state.view }
  }

  #matchesProjection(projection: ChartProjection<ID>, geometry: ChartElementGeometry): boolean {
    if (projection.viewport.width !== geometry.width || projection.viewport.height !== geometry.height) return false
    const basis = this.#projectionBasis
    const current = this.#readProjectionBasis()
    return basis?.model === current.model && basis.definition === current.definition && basis.view === current.view
  }

  #readGeometry(): ChartElementGeometry {
    const { root, canvas } = this.#options
    const canvasRect = canvas.getBoundingClientRect()
    const rootRect = root.getBoundingClientRect()
    const scaleX = clientScale(canvasRect.width, canvas.offsetWidth, this.#layoutSize?.width)
    const scaleY = clientScale(canvasRect.height, canvas.offsetHeight, this.#layoutSize?.height)
    return {
      canvasRect, scaleX, scaleY,
      width: canvasRect.width / scaleX || canvas.offsetWidth || rootRect.width,
      height: canvasRect.height / scaleY || canvas.offsetHeight || rootRect.height,
      left: (canvasRect.left - rootRect.left) / scaleX - root.clientLeft + root.scrollLeft,
      top: (canvasRect.top - rootRect.top) / scaleY - root.clientTop + root.scrollTop,
    }
  }

  #adaptScale(elapsed: number): boolean {
    const before = this.#renderScale
    if (elapsed > this.#policy.frameBudgetMs) this.#renderScale = Math.max(this.#policy.minimumRenderScale, before * 0.85)
    else if (elapsed < this.#policy.frameBudgetMs * 0.6) this.#renderScale = Math.min(this.#policy.maximumRenderScale, before * 1.05)
    return Math.abs(this.#renderScale - before) > 0.001
  }

  #refreshAccessibility(anchorID?: ID, refreshLabels = false): void {
    if (this.#accessibilityLimit === 0) return
    const model = this.controller.getModel()
    const state = this.controller.getSnapshot().state
    const anchor = anchorID ?? state.cursor
    const anchorIndex = anchor === null ? -1 : model.indexOf(anchor)
    const anchorOutsideWindow = anchorIndex >= 0
      && (anchorIndex < this.#accessibilityStart || anchorIndex >= this.#accessibilityStart + this.#accessibilityCount)
    const windowChanged = model !== this.#accessibilityModel || anchorOutsideWindow
    if (windowChanged || refreshLabels || this.#accessibilityPending) {
      const count = Math.min(model.size, this.#accessibilityLimit)
      const start = !windowChanged ? this.#accessibilityStart : anchorIndex < 0 || count === 0 ? 0
        : Math.min(Math.max(0, anchorIndex - Math.floor(count / 2)), model.size - count)
      const desired: Array<{ readonly id: ID; readonly index: number; readonly text: string }> = []
      this.#accessibilityPending = true
      for (let index = start; index < start + count; index += 1) {
        const id = model.identityAt(index)
        if (id !== null) desired.push({ id, index, text: this.#label(id, index) })
      }
      if (!this.#active || this.controller.getModel() !== model || this.controller.getSnapshot().state !== state) return

      const document = this.#options.root.ownerDocument
      const tree = this.#list.getRootNode()
      const focusRoot = tree instanceof this.#view.ShadowRoot ? tree : document
      const focused = focusRoot.activeElement
      const focusedOption = focused instanceof this.#view.HTMLElement && focused.parentNode === this.#list ? focused : null
      for (const [id, node] of this.#nodes) {
        const index = model.indexOf(id)
        if (index >= start && index < start + count) continue
        if (this.#list.getAttribute('aria-activedescendant') === node.id) this.#list.removeAttribute('aria-activedescendant')
        node.remove()
        this.#nodes.delete(id)
      }
      let next = this.#list.firstElementChild
      for (const { id, index, text } of desired) {
        let option = this.#nodes.get(id)
        if (option === undefined) {
          option = document.createElement('div')
          option.id = `${this.#prefix}-${stableIDElementToken(id)}`
          option.setAttribute('role', 'option')
          option.setAttribute('tabindex', '-1')
          this.#nodes.set(id, option)
        }
        syncAttribute(option, 'aria-posinset', String(index + 1))
        syncAttribute(option, 'aria-setsize', String(model.size))
        syncAttribute(option, 'data-active', state.activeDatum === id ? '' : null)
        syncAttribute(option, 'aria-current', state.cursor === id ? 'true' : null)
        syncAttribute(option, 'aria-selected', String(chartSelectionContains(state.selection, id)))
        if (option.textContent !== text) option.textContent = text
        if (next !== option) this.#list.insertBefore(option, next)
        next = option.nextElementSibling
      }
      this.#accessibilityStart = start
      this.#accessibilityCount = count
      this.#accessibilityModel = model
      this.#accessibilityActive = state.activeDatum
      this.#accessibilityCursor = state.cursor
      this.#accessibilitySelection = state.selection
      this.#accessibilityPending = false
      const current = state.cursor === null ? undefined : this.#nodes.get(state.cursor)
      this.#describeCursor()
      syncAttribute(this.#list, 'aria-activedescendant', current?.id ?? null)
      if (focusedOption !== null && (focusedOption.parentNode !== this.#list || focusRoot.activeElement !== focusedOption)) {
        const destination = focusedOption.parentNode === this.#list ? focusedOption : current ?? this.#options.root
        destination.focus({ preventScroll: true })
      }
      return
    }
    if (state.activeDatum !== this.#accessibilityActive) {
      if (this.#accessibilityActive !== null) this.#nodes.get(this.#accessibilityActive)?.removeAttribute('data-active')
      if (state.activeDatum !== null) this.#nodes.get(state.activeDatum)?.setAttribute('data-active', '')
      this.#accessibilityActive = state.activeDatum
    }
    if (state.cursor !== this.#accessibilityCursor) {
      if (this.#accessibilityCursor !== null) this.#nodes.get(this.#accessibilityCursor)?.removeAttribute('aria-current')
      const current = state.cursor === null ? undefined : this.#nodes.get(state.cursor)
      if (current === undefined) this.#list.removeAttribute('aria-activedescendant')
      else { current.setAttribute('aria-current', 'true'); this.#list.setAttribute('aria-activedescendant', current.id) }
      this.#accessibilityCursor = state.cursor
      this.#describeCursor()
    }
    if (state.selection !== this.#accessibilitySelection) {
      for (const [id, node] of this.#nodes) syncAttribute(node, 'aria-selected', String(chartSelectionContains(state.selection, id)))
      this.#accessibilitySelection = state.selection
    }
  }

  #label(id: ID, index: number): string {
    return this.#options.getAccessibleDatumLabel?.(id, index) ?? `Data point ${index + 1}: ${String(id)}`
  }

  #announceView(axisID: ID): void {
    const view = this.controller.getSnapshot().state.view?.axes.find((axis) => axis.axisID === axisID)
    if (view === undefined) return
    const layout = this.#projection?.layout?.axes.find((axis) => axis.axis.id === axisID)
    const name = layout?.axis.label ?? String(axisID)
    if (view.visible.kind === 'continuous') {
      this.#live.textContent = `${name} range ${view.visible.minimum} to ${view.visible.maximum}`
      return
    }
    const categories = view.categories?.slice(view.visible.start, view.visible.end)
    this.#live.textContent = categories === undefined || categories.length === 0
      ? `${name} items ${view.visible.start + 1} to ${view.visible.end}`
      : `${name} range ${String(categories[0])} to ${String(categories.at(-1))}`
  }
}

function syncAttribute(element: Element, name: string, value: string | null): void {
  if (element.getAttribute(name) === value) return
  if (value === null) element.removeAttribute(name)
  else element.setAttribute(name, value)
}

function hitAt<ID extends StableID>(projection: ChartProjection<ID>, geometry: ChartElementGeometry, clientX: number, clientY: number): ID | null {
  const { canvasRect, scaleX, scaleY } = geometry
  const x = (clientX - canvasRect.left) / scaleX, y = (clientY - canvasRect.top) / scaleY
  const hit = hitTestChartProjection(projection, { x, y, maximumHits: 1 })[0]
  return hit?.kind === 'datum' ? hit.id : null
}

type AttributeSnapshot = ReadonlyMap<string, string | null>

function addDescription(element: Element, token: string): void {
  const tokens = element.getAttribute('aria-describedby')?.split(/\s+/u).filter(Boolean) ?? []
  if (!tokens.includes(token)) element.setAttribute('aria-describedby', [...tokens, token].join(' '))
}

function removeDescription(element: Element, token: string): void {
  const tokens = element.getAttribute('aria-describedby')?.split(/\s+/u).filter(Boolean)
  if (!tokens?.includes(token)) return
  const remaining = tokens.filter((value) => value !== token)
  if (remaining.length > 0) element.setAttribute('aria-describedby', remaining.join(' '))
  else element.removeAttribute('aria-describedby')
}

function snapshotAttributes(element: Element, names: readonly string[]): AttributeSnapshot {
  return new Map(names.map((name) => [name, element.getAttribute(name)]))
}

function restoreAttributes(element: Element, snapshot: AttributeSnapshot): void {
  for (const [name, value] of snapshot) {
    if (value === null) element.removeAttribute(name)
    else element.setAttribute(name, value)
  }
}

function createAssistiveContainer(document: Document, id: string, role: string): HTMLDivElement {
  const element = document.createElement('div')
  element.id = id
  element.setAttribute('role', role)
  element.style.position = 'absolute'
  element.style.width = '1px'
  element.style.height = '1px'
  element.style.padding = '0'
  element.style.margin = '-1px'
  element.style.overflow = 'hidden'
  element.style.clipPath = 'inset(50%)'
  element.style.whiteSpace = 'nowrap'
  return element
}
