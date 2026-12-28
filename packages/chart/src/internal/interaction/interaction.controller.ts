import { tryCreateChartViewState } from '../../contract.js'
import type { ChartResult } from '../../result.js'
import { IDENTITY_CHART_VIEW_TRANSFORM } from '../../scale.js'
import type { ChartDefinition, ChartDefinitionState } from '../definition/definition.contracts.js'
import { everyLayerRules } from '../definition/every-layer.rules.js'
import { resolveChartDefinition } from '../definition/resolve.js'
import type { ChartPlotInsets, ChartPlotRect, ChartViewport } from '../layout/layout.contracts.js'
import { DEFAULT_CHART_PLOT_INSETS } from '../layout/plot.js'
import type { ChartLimits, ChartModel, ChartModelState, ChartPatch } from '../model/model.contracts.js'
import { tryApplyChartPatch, tryCreateChartModel, tryCreateLayoutIdentityModel, tryReplaceChartModel } from '../model/model.state.js'
import { everyLayerProjector } from '../projection/every-layer.projector.js'
import type { ChartProjection, ChartProjectionInput } from '../projection/project.js'
import { projectChartDefinition } from '../projection/project-definition.js'
import { projectChartModel } from '../projection/project-model.js'
import { captureChartProjectionInput, DEFAULT_MAXIMUM_CHART_REPRESENTATIVES, MAXIMUM_CHART_REPRESENTATIVES } from '../projection/projection.input.js'
import { chartFail, chartOK } from '../chart.result.js'
import { type ChartAbilities, type ChartFeature, chartViewRules, withFeatures } from './chart-features.js'
import {
  type ChartCommand,
  type ChartControlFlags,
  type ChartControlledValues,
  type ChartEvent,
  type ChartState,
  carryChartState,
  reconcileChartState,
  reduceEvent,
  sameSelection as sameChartSelection,
  tryCreateChartState,
} from './interaction.state.js'
import { chartAxisView, type ChartAxisViewCapability, type ChartViewPhase } from './interaction.view.js'
import { sameAxisView, sameChartView, sameTrailingView, sameViewDomain, sameWindow } from './view-contract.js'
import type { StableID } from '@sectile/core'
import { unwrap } from '@sectile/core/result'
import { createRevisionSnapshot, type RevisionSnapshot } from '@sectile/core/revision'

const MAX_CHART_PUBLICATIONS_PER_DRAIN = 1_024

interface ChartControllerOptionsBase<ID extends StableID> {
  readonly limits?: ChartLimits
  readonly initialValues?: ChartControlledValues<ID>
  readonly controlled?: ChartControlledValues<ID>
}

export interface ChartModelControllerOptions<ID extends StableID = StableID> extends ChartControllerOptionsBase<ID> {
  readonly model: ChartModel<ID>
  readonly definition?: never
  readonly viewCapabilities?: never
}

export interface ChartDefinitionControllerOptions<ID extends StableID = StableID> extends ChartControllerOptionsBase<ID> {
  readonly model?: never
  readonly definition: ChartDefinition<any, ID>
  readonly viewCapabilities?: readonly ChartAxisViewCapability<ID>[]
}

export type ChartControllerOptions<ID extends StableID = StableID> =
  | ChartModelControllerOptions<ID>
  | ChartDefinitionControllerOptions<ID>

export interface ComposedChartControllerOptions<ID extends StableID = StableID> extends ChartDefinitionControllerOptions<ID> {
  /** What the chart can do. A definition whose layers need another feature is refused. */
  readonly features: readonly ChartFeature[]
}

export interface ChartUpdate<ID extends StableID = StableID> {
  readonly snapshot: RevisionSnapshot<ChartState<ID>>
  readonly commands: readonly ChartCommand<ID>[]
}

export interface ChartReplacementOptions<ID extends StableID = StableID> {
  /**
   * Every value the owner holds, taken together with the new data. A value may name a datum that only the new data
   * has; one the new data does not have is answered with a request for the value that is left.
   */
  readonly controlled?: ChartControlledValues<ID>
  readonly expectedRevision?: number
}

export interface ChartDefinitionReplacementOptions<ID extends StableID = StableID> extends ChartReplacementOptions<ID> {
  /** The axes with a view. Left out, they stay as they are. */
  readonly viewCapabilities?: readonly ChartAxisViewCapability<ID>[]
  /** What the chart can do from this definition on, beside what it can do already. */
  readonly features?: readonly ChartFeature[]
}

export interface ChartController<ID extends StableID = StableID> {
  getModel(): ChartModelState<ID>
  getDefinition(): ChartDefinitionState<ID> | null
  getSnapshot(): RevisionSnapshot<ChartState<ID>>
  replaceModel(model: ChartModel<ID>, options?: ChartReplacementOptions<ID>): ChartResult<RevisionSnapshot<ChartState<ID>>>
  replaceDefinition<Datum>(
    definition: ChartDefinition<Datum, ID>,
    options?: ChartDefinitionReplacementOptions<ID>,
  ): ChartResult<RevisionSnapshot<ChartState<ID>>>
  applyPatch(patch: ChartPatch<ID>, options?: ChartReplacementOptions<ID>): ChartResult<RevisionSnapshot<ChartState<ID>>>
  syncControlledValues(values: ChartControlledValues<ID>): ChartResult<RevisionSnapshot<ChartState<ID>>>
  dispatch(event: ChartEvent<ID>, expectedRevision?: number): ChartResult<ChartUpdate<ID>>
  project(input: ChartProjectionInput): ChartResult<ChartProjection<ID>>
  subscribeSnapshots(listener: (snapshot: RevisionSnapshot<ChartState<ID>>) => void): () => void
  subscribeCommands(listener: (command: ChartCommand<ID>) => void): () => void
  dispose(): void
}

export interface PreparedChartLayout<ID extends StableID> {
  readonly identities: readonly ID[]
  project(viewport: ChartViewport, plot: ChartPlotRect, maximum: number):
    ChartResult<Pick<ChartProjection<ID>, 'profile' | 'coordinate' | 'radialGuides' | 'batches' | 'diagnostics'>>
  accept?(): void
}

export interface PreparedChartController<ID extends StableID> {
  readonly controller: ChartController<ID>
  replace(prepare: () => ChartResult<PreparedChartLayout<ID>>, expectedRevision?: number): ChartResult<RevisionSnapshot<ChartState<ID>>>
}

export function tryCreatePreparedChartController<ID extends StableID>(
  layout: PreparedChartLayout<ID>, limits: Readonly<Required<ChartLimits>>,
  initialValues?: Omit<ChartControlledValues<ID>, 'view'>, controlledValues: Omit<ChartControlledValues<ID>, 'view'> = {},
  dispose?: () => void,
): ChartResult<PreparedChartController<ID>> {
  const model = tryCreateLayoutIdentityModel(layout.identities, limits)
  if (!model.ok) return model
  const state = tryCreateChartState(model.value, { ...givenValues(initialValues), ...givenValues(controlledValues) })
  if (!state.ok) return state
  const owner = new ImmutableChartController({
    abilities: { rules: {}, projectors: {}, view: null }, layouts: { identify: tryCreateLayoutIdentityModel, project: projectPreparedLayout },
    model: model.value, state: state.value, controlled: controlFlags(controlledValues), layout, dispose,
  })
  layout.accept?.()
  return chartOK(Object.freeze({ controller: owner, replace: owner.replacePreparedLayout.bind(owner) }))
}

/** Creates a controller for a raw model or a definition with layers of any kind. */
export function createChartController<ID extends StableID>(options: ChartControllerOptions<ID>): ChartController<ID> {
  return unwrap(tryCreateChartController(options))
}

export function tryCreateChartController<ID extends StableID>(
  options: ChartControllerOptions<ID>,
): ChartResult<ChartController<ID>> {
  if (options === null || typeof options !== 'object') return invalidController('Chart controller options must be an object.')
  if ((options.model === undefined) === (options.definition === undefined)) {
    return invalidController('Chart controller requires exactly one model or declarative definition.')
  }
  const parts: ChartControllerParts = {
    abilities: { rules: everyLayerRules, projectors: everyLayerProjector, view: chartViewRules },
    models: { replace: tryReplaceChartModel, patch: tryApplyChartPatch, project: projectChartModel },
  }
  if (options.definition !== undefined) return createDefinitionController(parts, options)
  const model = tryCreateChartModel(options.model, options.limits)
  if (!model.ok) return model
  const { controlled = {} } = options
  const state = tryCreateChartState(model.value, { ...givenValues(options.initialValues), ...givenValues(controlled) })
  if (!state.ok) return state
  return chartOK(new ImmutableChartController({ ...parts, model: model.value, state: state.value, controlled: controlFlags(controlled) }))
}

/**
 * Creates a controller for a definition that can do what its features say and nothing else, so a page carries the code
 * of those features alone. It takes no raw model.
 */
export function composeChartController<ID extends StableID>(options: ComposedChartControllerOptions<ID>): ChartController<ID> {
  return unwrap(tryComposeChartController(options))
}

export function tryComposeChartController<ID extends StableID>(
  options: ComposedChartControllerOptions<ID>,
): ChartResult<ChartController<ID>> {
  if (options === null || typeof options !== 'object') return invalidController('Chart controller options must be an object.')
  if (options.definition === undefined) return invalidController('A composed Chart controller requires a declarative definition.')
  const abilities = withFeatures({ rules: {}, projectors: {}, view: null }, options.features)
  return abilities === null ? invalidFeatures() : createDefinitionController({ abilities }, options)
}

function createDefinitionController<ID extends StableID>(
  parts: ChartControllerParts, options: ChartDefinitionControllerOptions<ID>,
): ChartResult<ChartController<ID>> {
  const definition = resolveChartDefinition(parts.abilities.rules, options.definition, { limits: options.limits ?? {} })
  if (!definition.ok) return definition
  const viewCapabilities = freezeCapabilities(options.viewCapabilities ?? [])
  let view: ChartState<ID>['view'] = null
  if (viewCapabilities.length > 0) {
    if (parts.abilities.view === null) return viewFeatureRequired()
    const created = parts.abilities.view.create(definition.value.axes, viewCapabilities)
    if (!created.ok) return created
    view = created.value
  }
  const { controlled = {} } = options
  const { model } = definition.value
  const state = tryCreateChartState(model, { view, ...givenValues(options.initialValues), ...givenValues(controlled) })
  if (!state.ok) return state
  return chartOK(new ImmutableChartController({
    ...parts, model, definition: definition.value, viewCapabilities, state: state.value, controlled: controlFlags(controlled),
  }))
}

/** The code a controller works with. A controller has no part that its data does not need. */
interface ChartControllerParts {
  readonly abilities: ChartAbilities
  /** Raw models. */
  readonly models?: {
    readonly replace: typeof tryReplaceChartModel
    readonly patch: typeof tryApplyChartPatch
    readonly project: typeof projectChartModel
  }
  /** Layouts that another owner prepares. */
  readonly layouts?: {
    readonly identify: typeof tryCreateLayoutIdentityModel
    readonly project: typeof projectPreparedLayout
  }
}

class ImmutableChartController<ID extends StableID> implements ChartController<ID> {
  readonly #models: ChartControllerParts['models']
  readonly #layouts: ChartControllerParts['layouts']
  #abilities: ChartAbilities
  #model: ChartModelState<ID>
  #definition: ChartDefinitionState<ID> | null
  #layout: PreparedChartLayout<ID> | undefined
  readonly #disposeLayout: (() => void) | undefined
  #viewCapabilities: readonly ChartAxisViewCapability<ID>[]
  #snapshot: RevisionSnapshot<ChartState<ID>>
  readonly #controlled: ChartControlFlags
  #controlledValues: ChartControlledValues<ID>
  readonly #listeners = new Set<(command: ChartCommand<ID>) => void>()
  readonly #snapshotListeners = new Set<(snapshot: RevisionSnapshot<ChartState<ID>>) => void>()
  readonly #publicationQueue: ChartPublication<ID>[] = []
  #publicationHead = 0
  #publicationCount = 0
  #drainingPublications = false
  #projectionCache: ProjectionCache<ID> | null = null
  #pendingViewAcceptance: PendingViewAcceptance<ID> | null = null
  #disposed = false

  public constructor({
    abilities, models, layouts, model, definition, viewCapabilities = [], state, controlled, layout, dispose,
  }: ChartControllerParts & {
    readonly model: ChartModelState<ID>
    readonly definition?: ChartDefinitionState<ID>
    readonly viewCapabilities?: readonly ChartAxisViewCapability<ID>[]
    readonly state: ChartState<ID>
    readonly controlled: ChartControlFlags
    readonly layout?: PreparedChartLayout<ID>
    readonly dispose?: (() => void) | undefined
  }) {
    this.#abilities = abilities
    this.#models = models
    this.#layouts = layouts
    this.#model = model
    this.#definition = definition ?? null
    this.#viewCapabilities = viewCapabilities
    this.#snapshot = createRevisionSnapshot(state)
    this.#controlled = controlled
    this.#controlledValues = controlledValuesFromState(state, controlled)
    this.#layout = layout
    this.#disposeLayout = dispose
  }

  public getModel(): ChartModelState<ID> { return this.#model }
  public getDefinition(): ChartDefinitionState<ID> | null { return this.#definition }
  public getSnapshot(): RevisionSnapshot<ChartState<ID>> { return this.#snapshot }

  public replacePreparedLayout(prepare: () => ChartResult<PreparedChartLayout<ID>>,
    expectedRevision = this.#snapshot.revision,
  ): ChartResult<RevisionSnapshot<ChartState<ID>>> {
    const ready = this.#ready(expectedRevision)
    if (!ready.ok) return ready
    if (this.#layouts === undefined) return invalidController('Chart controller does not own a prepared layout.')
    const prepared = prepare()
    if (!prepared.ok) return prepared
    const current = this.#ready(expectedRevision)
    if (!current.ok) return current
    const layout = prepared.value
    const model = this.#layouts.identify(layout.identities, this.#model.limits, this.#model)
    if (!model.ok) return model
    return this.#commitModel(model.value, null, null, [], { layout })
  }

  public replaceModel(
    input: ChartModel<ID>,
    options: ChartReplacementOptions<ID> = {},
  ): ChartResult<RevisionSnapshot<ChartState<ID>>> {
    const held = this.#replacement(options)
    if (!held.ok) return held
    if (this.#layouts !== undefined) return preparedLayoutRequired()
    if (this.#models === undefined) {
      return chartFail('transition-rejection', 'chart-controller-invalid', 'A composed Chart controller takes definitions. Use replaceDefinition(), or createChartController() for raw models.')
    }
    const nextModel = this.#models.replace(this.#model, input)
    if (!nextModel.ok) return nextModel
    if (nextModel.value === this.#model && this.#definition === null) return this.#sameData(held.value)
    return this.#commitModel(
      nextModel.value,
      this.#controlled.view === true ? this.#heldView(held.value) : null,
      null,
      Object.freeze([]),
      { values: held.value },
    )
  }

  public replaceDefinition<Datum>(
    input: ChartDefinition<Datum, ID>,
    options: ChartDefinitionReplacementOptions<ID> = {},
  ): ChartResult<RevisionSnapshot<ChartState<ID>>> {
    const held = this.#replacement(options)
    if (!held.ok) return held
    if (this.#layouts !== undefined) return preparedLayoutRequired()
    const abilities = withFeatures(this.#abilities, options.features ?? [])
    if (abilities === null) return invalidFeatures()
    const next = resolveChartDefinition(abilities.rules, input, {
      limits: this.#model.limits, ...(this.#definition === null ? {} : { previous: this.#definition }),
    })
    if (!next.ok) return next
    const capabilities = freezeCapabilities(options.viewCapabilities ?? this.#viewCapabilities)
    let view = this.#heldView(held.value)
    if (capabilities.length === 0) {
      if (this.#controlled.view !== true) view = null
    }
    else if (abilities.view === null) return viewFeatureRequired()
    else if (view === null) {
      if (this.#controlled.view !== true) {
        const created = abilities.view.create(next.value.axes, capabilities)
        if (!created.ok) return created
        view = created.value
      }
    }
    else {
      const reconciled = abilities.view.reconcile(view, next.value.axes, capabilities)
      if (!reconciled.ok) return reconciled
      view = reconciled.value
    }
    if (next.value === this.#definition && view === this.#snapshot.state.view
      && sameCapabilities(capabilities, this.#viewCapabilities)) {
      this.#abilities = abilities
      return this.#sameData(held.value)
    }
    return this.#commitModel(next.value.model, view, next.value, capabilities, { values: held.value, abilities })
  }

  public applyPatch(
    patch: ChartPatch<ID>,
    options: ChartReplacementOptions<ID> = {},
  ): ChartResult<RevisionSnapshot<ChartState<ID>>> {
    const held = this.#replacement(options)
    if (!held.ok) return held
    if (this.#layouts !== undefined) return preparedLayoutRequired()
    if (this.#definition !== null || this.#models === undefined) {
      return chartFail(
        'transition-rejection',
        'chart-patch-invalid',
        'Raw Chart model patches require a model-backed controller. Use replaceDefinition() for definition-backed controllers.',
      )
    }
    const nextModel = this.#models.patch(this.#model, patch)
    if (!nextModel.ok) return nextModel
    if (nextModel.value === this.#model) return this.#sameData(held.value)
    return this.#commitModel(nextModel.value, this.#heldView(held.value), null, this.#viewCapabilities, { values: held.value })
  }

  /** Checks a replacement before any of its data is read and returns the values the owner holds, when it gives them. */
  #replacement(options: ChartReplacementOptions<ID>): ChartResult<ChartControlledValues<ID> | null> {
    if (options === null || typeof options !== 'object') return invalidController('Chart replacement options must be an object.')
    const ready = this.#ready(options.expectedRevision ?? this.#snapshot.revision)
    if (!ready.ok) return ready
    const values = options.controlled
    if (values === undefined) return chartOK(null)
    if (values === null || typeof values !== 'object' || !sameControlledShape(values, this.#controlled)) {
      return invalidController('Controlled chart value shape must remain stable for the controller lifetime.')
    }
    if (values.view === undefined || values.view === null) return chartOK(values)
    const view = tryCreateChartViewState(values.view.axes, values.view.revision)
    return view.ok ? chartOK({ ...values, view: view.value }) : view
  }

  #heldView(values: ChartControlledValues<ID> | null): ChartState<ID>['view'] {
    return values === null || values.view === undefined ? this.#snapshot.state.view : values.view
  }

  /** The data is the one the chart already shows, so only the values of the owner count. */
  #sameData(values: ChartControlledValues<ID> | null): ChartResult<RevisionSnapshot<ChartState<ID>>> {
    return values === null ? chartOK(this.#snapshot) : this.syncControlledValues(values)
  }

  public syncControlledValues(values: ChartControlledValues<ID>): ChartResult<RevisionSnapshot<ChartState<ID>>> {
    if (this.#disposed) return disposedController()
    if (values === null || typeof values !== 'object' || !sameControlledShape(values, this.#controlled)) {
      return invalidController('Controlled chart value shape must remain stable for the controller lifetime.')
    }
    const pendingView = this.#pendingViewAcceptance
    const incomingView = this.#controlled.view === true ? values.view ?? null : null
    if (pendingView?.requireDomainMatch === true && !sameViewDomain(incomingView, pendingView.proposed)) {
      return chartFail(
        'transition-rejection',
        'chart-view-invalid',
        'Controlled Chart view must match the current reconciled definition domain before it can be accepted.',
      )
    }
    const next = reconcileChartState(this.#snapshot.state, this.#model, values)
    if (!next.ok) return next
    const previousState = this.#snapshot.state
    const acceptedViewPhases = pendingView !== null && this.#controlled.view === true
      && !sameChartView(incomingView, pendingView.previous)
      ? pendingView.phases
      : []
    const stateChanged = next.value !== previousState
    const commands: ChartCommand<ID>[] = []
    if (stateChanged) commands.push(Object.freeze({ type: 'render-requested', generation: next.value.generation }))
    if (stateChanged && next.value.cursor !== previousState.cursor && next.value.cursor !== null) {
      commands.push(Object.freeze({ type: 'focus-datum', id: next.value.cursor }))
      commands.push(Object.freeze({ type: 'announce-datum', id: next.value.cursor }))
    }
    for (const phase of acceptedViewPhases) {
      commands.push(Object.freeze({ type: 'view-phase', axisID: phase.axisID, phase: phase.phase, changed: true }))
    }
    if (!stateChanged && commands.length === 0) {
      this.#controlledValues = controlledValuesFromState(previousState, this.#controlled)
      this.#pendingViewAcceptance = null
      return chartOK(this.#snapshot)
    }
    if (stateChanged && this.#snapshot.revision === Number.MAX_SAFE_INTEGER) return revisionExhausted()
    const reserved = this.#reservePublication()
    if (!reserved.ok) return reserved
    const projectionViewChanged = stateChanged && !sameChartView(next.value.view, previousState.view)
    if (stateChanged) this.#snapshot = createRevisionSnapshot(next.value, this.#snapshot.revision + 1)
    const committedSnapshot = this.#snapshot
    this.#controlledValues = controlledValuesFromState(committedSnapshot.state, this.#controlled)
    this.#pendingViewAcceptance = null
    if (projectionViewChanged) this.#projectionCache = null
    this.#publish(this.#publication(committedSnapshot, commands, stateChanged))
    return chartOK(committedSnapshot)
  }

  public dispatch(
    event: ChartEvent<ID>,
    expectedRevision: number = this.#snapshot.revision,
  ): ChartResult<ChartUpdate<ID>> {
    const ready = this.#ready(expectedRevision)
    if (!ready.ok) return ready
    const reduced = reduceEvent(this.#abilities.view?.reduce, {
      model: this.#model, state: this.#snapshot.state, event, controlled: this.#controlled,
    })
    if (!reduced.ok) return reduced
    if (!reduced.value.changed && reduced.value.commands.length === 0) {
      return chartOK(Object.freeze({ snapshot: this.#snapshot, commands: reduced.value.commands }))
    }
    if (reduced.value.changed && this.#snapshot.revision === Number.MAX_SAFE_INTEGER) return revisionExhausted()
    const reserved = this.#reservePublication()
    if (!reserved.ok) return reserved
    const requestedView = reduced.value.commands.find((command) => command.type === 'view-change-requested')
    if (requestedView?.type === 'view-change-requested') {
      const phases = requestedView.phases ?? ('axisID' in event
        ? Object.freeze([Object.freeze({ axisID: event.axisID, phase: requestedView.phase })])
        : Object.freeze([]))
      this.#pendingViewAcceptance = Object.freeze({
        previous: this.#controlledValues.view ?? null,
        proposed: requestedView.view,
        phases,
        requireDomainMatch: false,
      })
    }
    if (reduced.value.changed) {
      const projectionViewChanged = !sameChartView(reduced.value.state.view, this.#snapshot.state.view)
      this.#snapshot = createRevisionSnapshot(reduced.value.state, this.#snapshot.revision + 1)
      if (projectionViewChanged) this.#projectionCache = null
    }
    const update = Object.freeze({ snapshot: this.#snapshot, commands: reduced.value.commands })
    this.#publish(this.#publication(update.snapshot, update.commands, reduced.value.changed))
    return chartOK(update)
  }

  public project(input: ChartProjectionInput): ChartResult<ChartProjection<ID>> {
    if (this.#disposed) return disposedController()
    if (input === null || typeof input !== 'object') return invalidController('Chart projection input must be an object.')
    const previousCache = this.#projectionCache
    const captured = captureChartProjectionInput(input, previousCache?.request)
    if (!captured.ok) return captured
    input = captured.value
    const view = input.view ?? this.#snapshot.state.view ?? undefined
    if (previousCache !== null && this.#projectionCache === previousCache
      && captured === previousCache.request && previousCache.generation === this.#model.generation
      && previousCache.view === view) return previousCache.result
    const transform = input.viewTransform ?? IDENTITY_CHART_VIEW_TRANSFORM
    const insets = input.insets === undefined ? DEFAULT_CHART_PLOT_INSETS : input.insets
    const cacheable = cacheSafeViewport(input.viewport)
      && input.xScale === undefined && input.yScale === undefined && input.previous === undefined
      && input.view === undefined && validCacheInsets(insets)
    if (cacheable && this.#projectionCache !== null
      && sameProjectionRequest(this.#projectionCache, this.#model, input, transform, view, insets)) {
      return this.#projectionCache.result
    }
    const resolved = {
      ...input,
      viewTransform: transform,
      ...(view === undefined ? {} : { view }),
    }
    const projection = this.#project(resolved)
    if (cacheable && projection.ok) {
      this.#projectionCache = projectionCache(this.#model, input, transform, view, insets, projection, captured)
    }
    return projection
  }

  #project(input: ChartProjectionInput): ChartResult<ChartProjection<ID>> {
    if (this.#layout !== undefined && this.#layouts !== undefined) return this.#layouts.project(this.#layout, this.#model, input)
    if (this.#definition !== null) return projectChartDefinition(this.#abilities.projectors, this.#definition, input)
    return this.#models === undefined ? invalidController('Chart controller has nothing to project.') : this.#models.project(this.#model, input)
  }

  public subscribeCommands(listener: (command: ChartCommand<ID>) => void): () => void {
    if (this.#disposed || typeof listener !== 'function') return (): void => undefined
    this.#listeners.add(listener)
    let active = true
    return (): void => {
      if (!active) return
      active = false
      this.#listeners.delete(listener)
    }
  }

  public subscribeSnapshots(listener: (snapshot: RevisionSnapshot<ChartState<ID>>) => void): () => void {
    if (this.#disposed || typeof listener !== 'function') return (): void => undefined
    this.#snapshotListeners.add(listener)
    let active = true
    return (): void => {
      if (!active) return
      active = false
      this.#snapshotListeners.delete(listener)
    }
  }

  public dispose(): void {
    if (this.#disposed) return
    this.#disposed = true
    this.#listeners.clear()
    this.#snapshotListeners.clear()
    this.#projectionCache = null
    this.#layout = undefined
    this.#disposeLayout?.()
    this.#pendingViewAcceptance = null
    if (!this.#drainingPublications) {
      this.#publicationQueue.length = 0
      this.#publicationHead = 0
      this.#publicationCount = 0
    }
  }

  #commitModel(
    model: ChartModelState<ID>,
    view: ChartState<ID>['view'] = this.#snapshot.state.view,
    definition: ChartDefinitionState<ID> | null = this.#definition,
    capabilities: readonly ChartAxisViewCapability<ID>[] = this.#viewCapabilities,
    { layout, values = null, abilities = this.#abilities }: {
      readonly layout?: PreparedChartLayout<ID>
      readonly values?: ChartControlledValues<ID> | null
      readonly abilities?: ChartAbilities
    } = {},
  ): ChartResult<RevisionSnapshot<ChartState<ID>>> {
    if (this.#snapshot.revision === Number.MAX_SAFE_INTEGER) return revisionExhausted()
    const previousState = this.#snapshot.state
    const cursor = layout !== undefined && this.#controlled.cursor !== true && previousState.cursor !== null
      && model.indexOf(previousState.cursor) < 0 ? model.identityAt(0) : undefined
    const state = carryChartState(previousState, model, { ...values, view, ...(cursor === undefined ? {} : { cursor }) })
    if (!state.ok) return state
    const owned = values ?? this.#controlledValues
    const commands: ChartCommand<ID>[] = []
    if (this.#controlled.activeDatum === true && state.value.activeDatum !== (owned.activeDatum ?? null)) {
      commands.push(Object.freeze({ type: 'active-change-requested', id: state.value.activeDatum }))
    }
    if (this.#controlled.cursor === true && state.value.cursor !== (owned.cursor ?? null)) {
      commands.push(Object.freeze({ type: 'cursor-change-requested', id: state.value.cursor }))
    } else if (values !== null && state.value.cursor !== null && state.value.cursor !== previousState.cursor) {
      commands.push(Object.freeze({ type: 'focus-datum', id: state.value.cursor }))
      commands.push(Object.freeze({ type: 'announce-datum', id: state.value.cursor }))
    }
    if (this.#controlled.selection === true && !sameChartSelection(state.value.selection, owned.selection)) {
      commands.push(Object.freeze({ type: 'selection-change-requested', selection: state.value.selection }))
    }
    let pendingView: PendingViewAcceptance<ID> | null = null
    if (this.#controlled.view === true && !sameChartView(state.value.view, owned.view ?? null)
      && state.value.view !== null) {
      const phases = changedViewPhases(owned.view ?? null, state.value.view, 'settled')
      commands.push(Object.freeze({ type: 'view-change-requested', view: state.value.view, phase: 'settled' }))
      pendingView = Object.freeze({
        previous: owned.view ?? null,
        proposed: state.value.view,
        phases,
        requireDomainMatch: true,
      })
    }
    commands.push(Object.freeze({ type: 'render-requested', generation: model.generation }))
    const reserved = this.#reservePublication()
    if (!reserved.ok) return reserved
    if (values !== null) this.#controlledValues = Object.freeze({ ...values })
    this.#abilities = abilities
    this.#model = model
    this.#definition = definition
    this.#viewCapabilities = capabilities
    this.#layout = layout
    this.#projectionCache = null
    this.#snapshot = createRevisionSnapshot(state.value, this.#snapshot.revision + 1)
    const committedSnapshot = this.#snapshot
    this.#pendingViewAcceptance = pendingView
    layout?.accept?.()
    this.#publish(this.#publication(committedSnapshot, commands, true))
    return chartOK(committedSnapshot)
  }

  #ready(expectedRevision: number): ChartResult<true> {
    if (this.#disposed) return disposedController()
    if (!Number.isSafeInteger(expectedRevision) || expectedRevision < 0 || expectedRevision !== this.#snapshot.revision) {
      return chartFail('transition-rejection', 'stale-revision', 'Expected Chart revision does not match.', {
        expectedRevision,
        currentRevision: this.#snapshot.revision,
      })
    }
    return chartOK(true)
  }

  #reservePublication(): ChartResult<true> {
    if (this.#drainingPublications && this.#publicationCount >= MAX_CHART_PUBLICATIONS_PER_DRAIN) {
      return chartFail(
        'resource-rejection',
        'chart-publication-ceiling-exceeded',
        'Chart synchronous publication cascade exceeds its record ceiling.',
        { maximumPublications: MAX_CHART_PUBLICATIONS_PER_DRAIN },
      )
    }
    this.#publicationCount += 1
    return chartOK(true)
  }

  #publication(
    snapshot: RevisionSnapshot<ChartState<ID>>,
    commands: readonly ChartCommand<ID>[],
    notifySnapshot: boolean,
  ): ChartPublication<ID> {
    const publicationCommands = Object.freeze([...commands])
    return Object.freeze({
      snapshot,
      commands: publicationCommands,
      notifySnapshot,
      snapshotListeners: notifySnapshot ? Object.freeze([...this.#snapshotListeners]) : EMPTY_SNAPSHOT_LISTENERS,
      commandListeners: publicationCommands.length === 0 ? EMPTY_COMMAND_LISTENERS : Object.freeze([...this.#listeners]),
    })
  }

  #publish(publication: ChartPublication<ID>): void {
    this.#publicationQueue.push(publication)
    if (this.#drainingPublications) return
    this.#drainingPublications = true
    let firstError: unknown
    let hasError = false
    try {
      while (this.#publicationHead < this.#publicationQueue.length) {
        const current = this.#publicationQueue[this.#publicationHead]
        this.#publicationHead += 1
        if (current === undefined) continue
        if (current.notifySnapshot) {
          for (const listener of current.snapshotListeners) {
            try { listener(current.snapshot) }
            catch (error) {
              if (!hasError) { hasError = true; firstError = error }
            }
          }
        }
        for (const command of current.commands) {
          for (const listener of current.commandListeners) {
            try { listener(command) }
            catch (error) {
              if (!hasError) { hasError = true; firstError = error }
            }
          }
        }
      }
    }
    finally {
      this.#publicationQueue.length = 0
      this.#publicationHead = 0
      this.#publicationCount = 0
      this.#drainingPublications = false
    }
    if (hasError) throw firstError
  }
}

const EMPTY_SNAPSHOT_LISTENERS: readonly ((snapshot: RevisionSnapshot<ChartState<StableID>>) => void)[] = Object.freeze([])

const EMPTY_COMMAND_LISTENERS: readonly ((command: ChartCommand<StableID>) => void)[] = Object.freeze([])

interface ChartPublication<ID extends StableID> {
  readonly snapshot: RevisionSnapshot<ChartState<ID>>
  readonly commands: readonly ChartCommand<ID>[]
  readonly notifySnapshot: boolean
  readonly snapshotListeners: readonly ((snapshot: RevisionSnapshot<ChartState<ID>>) => void)[]
  readonly commandListeners: readonly ((command: ChartCommand<ID>) => void)[]
}

interface PendingViewPhase<ID extends StableID> {
  readonly axisID: ID
  readonly phase: ChartViewPhase
}

interface PendingViewAcceptance<ID extends StableID> {
  readonly previous: ChartState<ID>['view']
  readonly proposed: ChartState<ID>['view']
  readonly phases: readonly PendingViewPhase<ID>[]
  readonly requireDomainMatch: boolean
}

function changedViewPhases<ID extends StableID>(
  previous: ChartState<ID>['view'],
  next: NonNullable<ChartState<ID>['view']>,
  phase: ChartViewPhase,
): readonly PendingViewPhase<ID>[] {
  const phases: PendingViewPhase<ID>[] = []
  for (const axis of next.axes) {
    const prior = previous === null ? null : chartAxisView(previous, axis.axisID)
    if (prior === null || !sameAxisView(prior, axis)) phases.push(Object.freeze({ axisID: axis.axisID, phase }))
  }
  return Object.freeze(phases)
}

function sameCapabilities<ID extends StableID>(
  left: readonly ChartAxisViewCapability<ID>[],
  right: readonly ChartAxisViewCapability<ID>[],
): boolean {
  if (left.length !== right.length) return false
  for (let index = 0; index < left.length; index += 1) {
    const a = left[index]; const b = right[index]
    if (a === undefined || b === undefined || a.axisID !== b.axisID || !sameWindow(a.initial, b.initial)
      || a.minimumSpan !== b.minimumSpan || a.maximumSpan !== b.maximumSpan || a.update !== b.update
      || !sameTrailingView(a.trailing, b.trailing)) return false
  }
  return true
}

interface ProjectionCache<ID extends StableID> {
  readonly request: ChartResult<ChartProjectionInput>
  readonly generation: number
  readonly width: number
  readonly height: number
  readonly devicePixelRatio: number | undefined
  readonly maximumRepresentatives: number | undefined
  readonly xScale: number
  readonly xOffset: number
  readonly yScale: number
  readonly yOffset: number
  readonly insetTop: number
  readonly insetRight: number
  readonly insetBottom: number
  readonly insetLeft: number
  readonly explicitInsets: boolean
  readonly view: ChartProjectionInput['view']
  readonly result: Readonly<{ ok: true; value: ChartProjection<ID> }>
}

function projectionCache<ID extends StableID>(
  model: ChartModelState<ID>, input: ChartProjectionInput, transform: ChartProjectionInput['viewTransform'] & {},
  view: ChartProjectionInput['view'], insets: ChartPlotInsets, result: Readonly<{ ok: true; value: ChartProjection<ID> }>,
  request: ChartResult<ChartProjectionInput>,
): ProjectionCache<ID> {
  return {
    request,
    generation: model.generation,
    width: input.viewport.width,
    height: input.viewport.height,
    devicePixelRatio: input.viewport.devicePixelRatio,
    maximumRepresentatives: input.maximumRepresentatives,
    xScale: transform.xScale,
    xOffset: transform.xOffset,
    yScale: transform.yScale,
    yOffset: transform.yOffset,
    insetTop: insets.top,
    insetRight: insets.right,
    insetBottom: insets.bottom,
    insetLeft: insets.left,
    explicitInsets: input.insets !== undefined,
    view,
    result: Object.freeze(result),
  }
}

function sameProjectionRequest<ID extends StableID>(
  cache: ProjectionCache<ID>, model: ChartModelState<ID>, input: ChartProjectionInput,
  transform: ChartProjectionInput['viewTransform'] & {}, view: ChartProjectionInput['view'], insets: ChartPlotInsets,
): boolean {
  return cache.generation === model.generation
    && cache.width === input.viewport.width && cache.height === input.viewport.height
    && cache.devicePixelRatio === input.viewport.devicePixelRatio
    && cache.maximumRepresentatives === input.maximumRepresentatives
    && cache.xScale === transform.xScale && cache.xOffset === transform.xOffset
    && cache.yScale === transform.yScale && cache.yOffset === transform.yOffset
    && cache.insetTop === insets.top && cache.insetRight === insets.right
    && cache.insetBottom === insets.bottom && cache.insetLeft === insets.left
    && cache.explicitInsets === (input.insets !== undefined)
    && cache.view === view
}

function cacheSafeViewport(viewport: unknown): viewport is ChartProjectionInput['viewport'] {
  return viewport !== null && typeof viewport === 'object'
}

function projectPreparedLayout<ID extends StableID>(
  layout: PreparedChartLayout<ID>, model: ChartModelState<ID>, input: ChartProjectionInput,
): ChartResult<ChartProjection<ID>> {
  if (input.xScale !== undefined || input.yScale !== undefined || input.view !== undefined
    || input.viewTransform?.xScale !== 1 || input.viewTransform.yScale !== 1
    || input.viewTransform.xOffset !== 0 || input.viewTransform.yOffset !== 0) {
    return chartFail('construction', 'chart-projection-invalid', 'Prepared charts use their own layout axes and viewport.')
  }
  const { width, height, devicePixelRatio } = input.viewport
  const { top, right, bottom, left } = input.insets ?? { top: 0, right: 0, bottom: 0, left: 0 }
  const plot = { x: left, y: top, width: width - left - right, height: height - top - bottom }
  if (![width, height, devicePixelRatio ?? 1, plot.width, plot.height].every((value) => Number.isFinite(Math.fround(value)) && Math.fround(value) > 0)
    || ![top, right, bottom, left].every((value) => Number.isFinite(value) && value >= 0)) {
    return chartFail('construction', 'chart-layout-invalid', 'Prepared chart insets must leave a finite positive plot.')
  }
  const maximum = input.maximumRepresentatives ?? DEFAULT_MAXIMUM_CHART_REPRESENTATIVES
  if (!Number.isSafeInteger(maximum) || maximum < 0 || maximum > MAXIMUM_CHART_REPRESENTATIVES) {
    return chartFail('construction', 'chart-projection-invalid', 'Chart maximumRepresentatives must be within its supported range.')
  }
  const projected = layout.project(input.viewport, plot, maximum)
  if (!projected.ok) return projected
  return chartOK(Object.freeze({ ...projected.value, generation: model.generation, viewport: Object.freeze({ ...input.viewport }), identities: model.identities }))
}

function preparedLayoutRequired<T>(): ChartResult<T> {
  return chartFail('transition-rejection', 'chart-patch-invalid', 'Use the source replacement operation for this prepared Chart layout.')
}

function validCacheInsets(insets: unknown): insets is ChartPlotInsets {
  return insets !== null && typeof insets === 'object'
}

function freezeCapabilities<ID extends StableID>(
  capabilities: readonly ChartAxisViewCapability<ID>[],
): readonly ChartAxisViewCapability<ID>[] {
  return Object.freeze(capabilities.map((capability) => {
    if (capability === null || typeof capability !== 'object') return capability
    const captured = { ...capability }
    if (captured.initial !== undefined) captured.initial = Object.freeze({ ...captured.initial })
    if (captured.trailing !== undefined) captured.trailing = Object.freeze({ ...captured.trailing })
    return Object.freeze(captured)
  }))
}

function controlledValuesFromState<ID extends StableID>(
  state: ChartState<ID>,
  flags: ChartControlFlags,
): ChartControlledValues<ID> {
  return Object.freeze({
    ...(flags.activeDatum === true ? { activeDatum: state.activeDatum } : {}),
    ...(flags.cursor === true ? { cursor: state.cursor } : {}),
    ...(flags.selection === true ? { selection: state.selection } : {}),
    ...(flags.view === true ? { view: state.view } : {}),
  })
}

function controlFlags<ID extends StableID>(values: ChartControlledValues<ID>): ChartControlFlags {
  return Object.freeze({
    activeDatum: values.activeDatum !== undefined,
    cursor: values.cursor !== undefined,
    selection: values.selection !== undefined,
    view: values.view !== undefined,
  })
}

/** The values an owner gives. A key that is present without a value gives none. */
function givenValues<ID extends StableID>(values: ChartControlledValues<ID> | undefined): ChartControlledValues<ID> {
  return Object.fromEntries(Object.entries(values ?? {}).filter(([, value]) => value !== undefined)) as ChartControlledValues<ID>
}

function sameControlledShape<ID extends StableID>(values: ChartControlledValues<ID>, flags: ChartControlFlags): boolean {
  const given = controlFlags(values)
  return given.activeDatum === flags.activeDatum
    && given.cursor === flags.cursor
    && given.selection === flags.selection
    && given.view === flags.view
}

function invalidController<T>(message: string): ChartResult<T> {
  return chartFail('construction', 'chart-controller-invalid', message)
}

function invalidFeatures<T>(): ChartResult<T> {
  return invalidController('Chart features must be an array of the features this package exports.')
}

function viewFeatureRequired<T>(): ChartResult<T> {
  return invalidController('Chart view capabilities require chartViewFeature.')
}

function disposedController<T>(): ChartResult<T> {
  return chartFail('transition-rejection', 'chart-controller-disposed', 'Disposed Chart controller cannot be used.')
}

function revisionExhausted<T>(): ChartResult<T> {
  return chartFail('resource-rejection', 'revision-ceiling-reached', 'Chart revision is exhausted.')
}
