import type { ChartResult } from '../../result.js';
import { IDENTITY_CHART_VIEW_TRANSFORM } from '../../scale.js';
import type { ChartDefinition, ChartDefinitionState } from '../definition/contracts.js';
import { tryCreateChartDefinition, tryReplaceChartDefinition } from '../definition/resolve.js';
import type { ChartPlotInsets, ChartPlotRect, ChartViewport } from '../layout/contracts.js';
import { DEFAULT_CHART_PLOT_INSETS } from '../layout/plot.js';
import type { ChartLimits, ChartModel, ChartModelState, ChartPatch } from '../model/contracts.js';
import { tryApplyChartPatch, tryCreateChartModel, tryCreateLayoutIdentityModel, tryReplaceChartModel } from '../model/state.js';
import {
  type ChartProjection,
  type ChartProjectionInput,
  DEFAULT_MAXIMUM_CHART_REPRESENTATIVES,
  MAXIMUM_CHART_REPRESENTATIVES,
  tryCreateChartProjection,
} from '../projection/project.js';
import { captureChartProjectionInput } from '../projection/input.js';
import { chartFail, chartOK } from '../result.js';
import {
  type ChartCommand,
  type ChartControlFlags,
  type ChartControlledValues,
  type ChartEvent,
  type ChartState,
  reconcileChartState,
  reduceChartEvent,
  tryCreateChartState,
} from './state.js';
import {
  type ChartAxisViewCapability,
  type ChartViewPhase,
  reconcileChartAxisViewState,
  tryCreateChartAxisViewState,
} from './view.js';
import { sameTrailingView } from './trailing.js';
import type { StableID } from '@sectile/core';
import { unwrap } from '@sectile/core/result';
import { createRevisionSnapshot, type RevisionSnapshot } from '@sectile/core/revision';

const MAX_CHART_PUBLICATIONS_PER_DRAIN = 1_024;

interface ChartControllerOptionsBase<ID extends StableID> {
  readonly limits?: ChartLimits;
  readonly initialValues?: ChartControlledValues<ID>;
  readonly controlled?: ChartControlledValues<ID>;
}

export interface ChartModelControllerOptions<ID extends StableID = StableID> extends ChartControllerOptionsBase<ID> {
  readonly model: ChartModel<ID>;
  readonly definition?: never;
  readonly viewCapabilities?: never;
}

export interface ChartDefinitionControllerOptions<ID extends StableID = StableID> extends ChartControllerOptionsBase<ID> {
  readonly model?: never;
  readonly definition: ChartDefinition<any, ID>;
  readonly viewCapabilities?: readonly ChartAxisViewCapability<ID>[];
}

export type ChartControllerOptions<ID extends StableID = StableID> =
  | ChartModelControllerOptions<ID>
  | ChartDefinitionControllerOptions<ID>;

export interface ChartUpdate<ID extends StableID = StableID> {
  readonly snapshot: RevisionSnapshot<ChartState<ID>>;
  readonly commands: readonly ChartCommand<ID>[];
}

export interface ChartController<ID extends StableID = StableID> {
  getModel(): ChartModelState<ID>;
  getDefinition(): ChartDefinitionState<ID> | null;
  getSnapshot(): RevisionSnapshot<ChartState<ID>>;
  replaceModel(model: ChartModel<ID>, expectedRevision?: number): ChartResult<RevisionSnapshot<ChartState<ID>>>;
  replaceDefinition<Datum>(
    definition: ChartDefinition<Datum, ID>,
    viewCapabilities?: readonly ChartAxisViewCapability<ID>[],
    expectedRevision?: number,
  ): ChartResult<RevisionSnapshot<ChartState<ID>>>;
  applyPatch(patch: ChartPatch<ID>, expectedRevision?: number): ChartResult<RevisionSnapshot<ChartState<ID>>>;
  syncControlledValues(values: ChartControlledValues<ID>): ChartResult<RevisionSnapshot<ChartState<ID>>>;
  dispatch(event: ChartEvent<ID>, expectedRevision?: number): ChartResult<ChartUpdate<ID>>;
  project(input: ChartProjectionInput): ChartResult<ChartProjection<ID>>;
  subscribeSnapshots(listener: (snapshot: RevisionSnapshot<ChartState<ID>>) => void): () => void;
  subscribeCommands(listener: (command: ChartCommand<ID>) => void): () => void;
  dispose(): void;
}

export interface PreparedChartLayout<ID extends StableID> {
  readonly identities: readonly ID[];
  project(viewport: ChartViewport, plot: ChartPlotRect, maximum: number):
    ChartResult<Pick<ChartProjection<ID>, 'profile' | 'coordinate' | 'radialGuides' | 'batches' | 'diagnostics'>>;
  accept?(): void;
}

export interface PreparedChartController<ID extends StableID> {
  readonly controller: ChartController<ID>;
  replace(prepare: () => ChartResult<PreparedChartLayout<ID>>, expectedRevision?: number): ChartResult<RevisionSnapshot<ChartState<ID>>>;
}

export function tryCreatePreparedChartController<ID extends StableID>(
  layout: PreparedChartLayout<ID>, limits: Readonly<Required<ChartLimits>>,
  initialValues?: Omit<ChartControlledValues<ID>, 'view'>, controlledValues: Omit<ChartControlledValues<ID>, 'view'> = {},
  dispose?: () => void,
): ChartResult<PreparedChartController<ID>> {
  const model = tryCreateLayoutIdentityModel(layout.identities, limits);
  if (!model.ok) return model;
  const state = tryCreateChartState(model.value, { ...initialValues, ...controlledValues });
  if (!state.ok) return state;
  const flags = controlFlags(controlledValues);
  const owner = new ImmutableChartController(model.value, null, [], createRevisionSnapshot(state.value), flags,
    controlledValuesFromState(state.value, flags), layout, dispose);
  layout.accept?.();
  return chartOK(Object.freeze({ controller: owner, replace: owner.replacePreparedLayout.bind(owner) }));
}

export function createChartController<ID extends StableID>(options: ChartControllerOptions<ID>): ChartController<ID> {
  return unwrap(tryCreateChartController(options));
}

export function tryCreateChartController<ID extends StableID>(
  options: ChartControllerOptions<ID>,
): ChartResult<ChartController<ID>> {
  if (options === null || typeof options !== 'object') return invalidController('Chart controller options must be an object.');
  if ((options.model === undefined) === (options.definition === undefined)) {
    return invalidController('Chart controller requires exactly one model or declarative definition.');
  }
  const definition = options.definition === undefined
    ? chartOK(null)
    : tryCreateChartDefinition(options.definition, options.limits);
  if (!definition.ok) return definition;
  const model = definition.value === null
    ? tryCreateChartModel(options.model as ChartModel<ID>, options.limits)
    : chartOK(definition.value.model);
  if (!model.ok) return model;
  const controlledValues = options.controlled ?? {};
  const capabilities = options.definition === undefined
    ? Object.freeze([])
    : freezeCapabilities(options.viewCapabilities ?? []);
  const defaultView = definition.value === null || capabilities.length === 0
    ? chartOK(undefined)
    : tryCreateChartAxisViewState(definition.value.axes, capabilities);
  if (!defaultView.ok) return defaultView;
  const state = tryCreateChartState(model.value, {
    ...(defaultView.value === undefined ? {} : { view: defaultView.value }),
    ...(options.initialValues ?? {}),
    ...controlledValues,
  });
  if (!state.ok) return state;
  const controlled = controlFlags(controlledValues);
  return chartOK(new ImmutableChartController(
    model.value,
    definition.value,
    capabilities,
    createRevisionSnapshot(state.value),
    controlled,
    controlledValuesFromState(state.value, controlled),
  ));
}

class ImmutableChartController<ID extends StableID> implements ChartController<ID> {
  #model: ChartModelState<ID>;
  #definition: ChartDefinitionState<ID> | null;
  #layout: PreparedChartLayout<ID> | undefined;
  readonly #disposeLayout: (() => void) | undefined;
  #viewCapabilities: readonly ChartAxisViewCapability<ID>[];
  #snapshot: RevisionSnapshot<ChartState<ID>>;
  readonly #controlled: ChartControlFlags;
  #controlledValues: ChartControlledValues<ID>;
  readonly #listeners = new Set<(command: ChartCommand<ID>) => void>();
  readonly #snapshotListeners = new Set<(snapshot: RevisionSnapshot<ChartState<ID>>) => void>();
  readonly #publicationQueue: ChartPublication<ID>[] = [];
  #publicationHead = 0;
  #publicationCount = 0;
  #drainingPublications = false;
  #projectionCache: ProjectionCache<ID> | null = null;
  #pendingViewAcceptance: PendingViewAcceptance<ID> | null = null;
  #disposed = false;

  public constructor(
    model: ChartModelState<ID>,
    definition: ChartDefinitionState<ID> | null,
    viewCapabilities: readonly ChartAxisViewCapability<ID>[],
    snapshot: RevisionSnapshot<ChartState<ID>>,
    controlled: ChartControlFlags,
    controlledValues: ChartControlledValues<ID>,
    layout?: PreparedChartLayout<ID>,
    disposeLayout?: () => void,
  ) {
    this.#model = model;
    this.#definition = definition;
    this.#viewCapabilities = viewCapabilities;
    this.#snapshot = snapshot;
    this.#controlled = controlled;
    this.#controlledValues = controlledValues;
    this.#layout = layout;
    this.#disposeLayout = disposeLayout;
  }

  public getModel(): ChartModelState<ID> { return this.#model; }
  public getDefinition(): ChartDefinitionState<ID> | null { return this.#definition; }
  public getSnapshot(): RevisionSnapshot<ChartState<ID>> { return this.#snapshot; }

  public replacePreparedLayout(prepare: () => ChartResult<PreparedChartLayout<ID>>,
    expectedRevision = this.#snapshot.revision,
  ): ChartResult<RevisionSnapshot<ChartState<ID>>> {
    const ready = this.#ready(expectedRevision);
    if (!ready.ok) return ready;
    if (this.#layout === undefined) return invalidController('Chart controller does not own a prepared layout.');
    const prepared = prepare();
    if (!prepared.ok) return prepared;
    const current = this.#ready(expectedRevision);
    if (!current.ok) return current;
    const layout = prepared.value;
    const model = tryCreateLayoutIdentityModel(layout.identities, this.#model.limits, this.#model);
    if (!model.ok) return model;
    return this.#commitModel(model.value, null, null, [], layout);
  }

  public replaceModel(
    input: ChartModel<ID>,
    expectedRevision: number = this.#snapshot.revision,
  ): ChartResult<RevisionSnapshot<ChartState<ID>>> {
    const ready = this.#ready(expectedRevision);
    if (!ready.ok) return ready;
    if (this.#layout !== undefined) return preparedLayoutRequired();
    const nextModel = tryReplaceChartModel(this.#model, input);
    if (!nextModel.ok) return nextModel;
    if (nextModel.value === this.#model && this.#definition === null) return chartOK(this.#snapshot);
    return this.#commitModel(
      nextModel.value,
      this.#controlled.view === true ? this.#snapshot.state.view : null,
      null,
      Object.freeze([]),
    );
  }

  public replaceDefinition<Datum>(
    input: ChartDefinition<Datum, ID>,
    viewCapabilities: readonly ChartAxisViewCapability<ID>[] = this.#viewCapabilities,
    expectedRevision: number = this.#snapshot.revision,
  ): ChartResult<RevisionSnapshot<ChartState<ID>>> {
    const ready = this.#ready(expectedRevision);
    if (!ready.ok) return ready;
    if (this.#layout !== undefined) return preparedLayoutRequired();
    const next = this.#definition === null
      ? tryCreateChartDefinition(input, this.#model.limits)
      : tryReplaceChartDefinition(this.#definition, input, this.#model.limits);
    if (!next.ok) return next;
    const capabilities = freezeCapabilities(viewCapabilities);
    let view = this.#snapshot.state.view;
    if (capabilities.length === 0) {
      if (this.#controlled.view !== true) view = null;
    }
    else if (view === null) {
      if (this.#controlled.view !== true) {
        const created = tryCreateChartAxisViewState(next.value.axes, capabilities);
        if (!created.ok) return created;
        view = created.value;
      }
    }
    else {
      const reconciled = reconcileChartAxisViewState(view, next.value.axes, capabilities);
      if (!reconciled.ok) return reconciled;
      view = reconciled.value;
    }
    if (next.value === this.#definition && view === this.#snapshot.state.view
      && sameCapabilities(capabilities, this.#viewCapabilities)) return chartOK(this.#snapshot);
    return this.#commitModel(next.value.model, view, next.value, capabilities);
  }

  public applyPatch(
    patch: ChartPatch<ID>,
    expectedRevision: number = this.#snapshot.revision,
  ): ChartResult<RevisionSnapshot<ChartState<ID>>> {
    const ready = this.#ready(expectedRevision);
    if (!ready.ok) return ready;
    if (this.#layout !== undefined) return preparedLayoutRequired();
    if (this.#definition !== null) {
      return chartFail(
        'transition-rejection',
        'chart-patch-invalid',
        'Raw Chart model patches require a model-backed controller. Use replaceDefinition() for definition-backed controllers.',
      );
    }
    const nextModel = tryApplyChartPatch(this.#model, patch);
    if (!nextModel.ok) return nextModel;
    if (nextModel.value === this.#model) return chartOK(this.#snapshot);
    return this.#commitModel(nextModel.value, this.#snapshot.state.view, null, this.#viewCapabilities);
  }

  public syncControlledValues(values: ChartControlledValues<ID>): ChartResult<RevisionSnapshot<ChartState<ID>>> {
    if (this.#disposed) return disposedController();
    if (values === null || typeof values !== 'object' || !sameControlledShape(values, this.#controlled)) {
      return invalidController('Controlled chart value shape must remain stable for the controller lifetime.');
    }
    const pendingView = this.#pendingViewAcceptance;
    const incomingView = this.#controlled.view === true ? values.view ?? null : null;
    if (pendingView?.requireDomainMatch === true && !sameViewDomain(incomingView, pendingView.proposed)) {
      return chartFail(
        'transition-rejection',
        'chart-view-invalid',
        'Controlled Chart view must match the current reconciled definition domain before it can be accepted.',
      );
    }
    const next = reconcileChartState(this.#snapshot.state, this.#model, values);
    if (!next.ok) return next;
    const previousState = this.#snapshot.state;
    const acceptedViewPhases = pendingView !== null && this.#controlled.view === true
      && !sameChartView(incomingView, pendingView.previous)
      ? pendingView.phases
      : [];
    const stateChanged = next.value !== previousState;
    const commands: ChartCommand<ID>[] = [];
    if (stateChanged) commands.push(Object.freeze({ type: 'render-requested', generation: next.value.generation }));
    if (stateChanged && next.value.cursor !== previousState.cursor && next.value.cursor !== null) {
      commands.push(Object.freeze({ type: 'focus-datum', id: next.value.cursor }));
      commands.push(Object.freeze({ type: 'announce-datum', id: next.value.cursor }));
    }
    for (const phase of acceptedViewPhases) {
      commands.push(Object.freeze({ type: 'view-phase', axisID: phase.axisID, phase: phase.phase, changed: true }));
    }
    if (!stateChanged && commands.length === 0) {
      this.#controlledValues = controlledValuesFromState(previousState, this.#controlled);
      this.#pendingViewAcceptance = null;
      return chartOK(this.#snapshot);
    }
    if (stateChanged && this.#snapshot.revision === Number.MAX_SAFE_INTEGER) return revisionExhausted();
    const reserved = this.#reservePublication();
    if (!reserved.ok) return reserved;
    const projectionViewChanged = stateChanged && !sameChartView(next.value.view, previousState.view);
    if (stateChanged) this.#snapshot = createRevisionSnapshot(next.value, this.#snapshot.revision + 1);
    const committedSnapshot = this.#snapshot;
    this.#controlledValues = controlledValuesFromState(committedSnapshot.state, this.#controlled);
    this.#pendingViewAcceptance = null;
    if (projectionViewChanged) this.#projectionCache = null;
    this.#publish(this.#publication(committedSnapshot, commands, stateChanged));
    return chartOK(committedSnapshot);
  }

  public dispatch(
    event: ChartEvent<ID>,
    expectedRevision: number = this.#snapshot.revision,
  ): ChartResult<ChartUpdate<ID>> {
    const ready = this.#ready(expectedRevision);
    if (!ready.ok) return ready;
    const reduced = reduceChartEvent(this.#model, this.#snapshot.state, event, this.#controlled);
    if (!reduced.ok) return reduced;
    if (!reduced.value.changed && reduced.value.commands.length === 0) {
      return chartOK(Object.freeze({ snapshot: this.#snapshot, commands: reduced.value.commands }));
    }
    if (reduced.value.changed && this.#snapshot.revision === Number.MAX_SAFE_INTEGER) return revisionExhausted();
    const reserved = this.#reservePublication();
    if (!reserved.ok) return reserved;
    const requestedView = reduced.value.commands.find((command) => command.type === 'view-change-requested');
    if (requestedView?.type === 'view-change-requested') {
      const phases = requestedView.phases ?? ('axisID' in event
        ? Object.freeze([Object.freeze({ axisID: event.axisID, phase: requestedView.phase })])
        : Object.freeze([]));
      this.#pendingViewAcceptance = Object.freeze({
        previous: this.#controlledValues.view ?? null,
        proposed: requestedView.view,
        phases,
        requireDomainMatch: false,
      });
    }
    if (reduced.value.changed) {
      const projectionViewChanged = !sameChartView(reduced.value.state.view, this.#snapshot.state.view);
      this.#snapshot = createRevisionSnapshot(reduced.value.state, this.#snapshot.revision + 1);
      if (projectionViewChanged) this.#projectionCache = null;
    }
    const update = Object.freeze({ snapshot: this.#snapshot, commands: reduced.value.commands });
    this.#publish(this.#publication(update.snapshot, update.commands, reduced.value.changed));
    return chartOK(update);
  }

  public project(input: ChartProjectionInput): ChartResult<ChartProjection<ID>> {
    if (this.#disposed) return disposedController();
    if (input === null || typeof input !== 'object') return invalidController('Chart projection input must be an object.');
    const previousCache = this.#projectionCache;
    const captured = captureChartProjectionInput(input, previousCache?.request);
    if (!captured.ok) return captured;
    input = captured.value;
    const view = input.view ?? this.#snapshot.state.view ?? undefined;
    if (previousCache !== null && this.#projectionCache === previousCache
      && captured === previousCache.request && previousCache.generation === this.#model.generation
      && previousCache.view === view) return previousCache.result;
    const transform = input.viewTransform ?? IDENTITY_CHART_VIEW_TRANSFORM;
    const insets = input.insets === undefined ? DEFAULT_CHART_PLOT_INSETS : input.insets;
    const cacheable = cacheSafeViewport(input.viewport)
      && input.xScale === undefined && input.yScale === undefined && input.previous === undefined
      && input.view === undefined && validCacheInsets(insets);
    if (cacheable && this.#projectionCache !== null
      && sameProjectionRequest(this.#projectionCache, this.#model, input, transform, view, insets)) {
      return this.#projectionCache.result;
    }
    const resolved = {
      ...input,
      viewTransform: transform,
      ...(view === undefined ? {} : { view }),
    };
    const projection = this.#layout === undefined ? tryCreateChartProjection(this.#definition ?? this.#model, resolved)
      : projectPreparedLayout(this.#layout, this.#model, resolved);
    if (cacheable && projection.ok) {
      this.#projectionCache = projectionCache(this.#model, input, transform, view, insets, projection, captured);
    }
    return projection;
  }

  public subscribeCommands(listener: (command: ChartCommand<ID>) => void): () => void {
    if (this.#disposed || typeof listener !== 'function') return (): void => undefined;
    this.#listeners.add(listener);
    let active = true;
    return (): void => {
      if (!active) return;
      active = false;
      this.#listeners.delete(listener);
    };
  }

  public subscribeSnapshots(listener: (snapshot: RevisionSnapshot<ChartState<ID>>) => void): () => void {
    if (this.#disposed || typeof listener !== 'function') return (): void => undefined;
    this.#snapshotListeners.add(listener);
    let active = true;
    return (): void => {
      if (!active) return;
      active = false;
      this.#snapshotListeners.delete(listener);
    };
  }

  public dispose(): void {
    if (this.#disposed) return;
    this.#disposed = true;
    this.#listeners.clear();
    this.#snapshotListeners.clear();
    this.#projectionCache = null;
    this.#layout = undefined;
    this.#disposeLayout?.();
    this.#pendingViewAcceptance = null;
    if (!this.#drainingPublications) {
      this.#publicationQueue.length = 0;
      this.#publicationHead = 0;
      this.#publicationCount = 0;
    }
  }

  #commitModel(
    model: ChartModelState<ID>,
    view: ChartState<ID>['view'] = this.#snapshot.state.view,
    definition: ChartDefinitionState<ID> | null = this.#definition,
    capabilities: readonly ChartAxisViewCapability<ID>[] = this.#viewCapabilities,
    layout: PreparedChartLayout<ID> | undefined = undefined,
  ): ChartResult<RevisionSnapshot<ChartState<ID>>> {
    if (this.#snapshot.revision === Number.MAX_SAFE_INTEGER) return revisionExhausted();
    const previousState = this.#snapshot.state;
    const cursor = layout !== undefined && this.#controlled.cursor !== true && previousState.cursor !== null
      && model.indexOf(previousState.cursor) < 0 ? model.identityAt(0) : undefined;
    const state = reconcileChartState(previousState, model, { view, ...(cursor === undefined ? {} : { cursor }) });
    if (!state.ok) return state;
    const commands: ChartCommand<ID>[] = [];
    if (this.#controlled.activeDatum === true && state.value.activeDatum !== (this.#controlledValues.activeDatum ?? null)) {
      commands.push(Object.freeze({ type: 'active-change-requested', id: state.value.activeDatum }));
    }
    if (this.#controlled.cursor === true && state.value.cursor !== (this.#controlledValues.cursor ?? null)) {
      commands.push(Object.freeze({ type: 'cursor-change-requested', id: state.value.cursor }));
    }
    if (this.#controlled.selection === true && !sameChartSelection(state.value.selection, this.#controlledValues.selection)) {
      commands.push(Object.freeze({ type: 'selection-change-requested', selection: state.value.selection }));
    }
    let pendingView: PendingViewAcceptance<ID> | null = null;
    if (this.#controlled.view === true && !sameChartView(state.value.view, this.#controlledValues.view ?? null)
      && state.value.view !== null) {
      const phases = changedViewPhases(this.#controlledValues.view ?? null, state.value.view, 'settled');
      commands.push(Object.freeze({ type: 'view-change-requested', view: state.value.view, phase: 'settled' }));
      pendingView = Object.freeze({
        previous: this.#controlledValues.view ?? null,
        proposed: state.value.view,
        phases,
        requireDomainMatch: true,
      });
    }
    commands.push(Object.freeze({ type: 'render-requested', generation: model.generation }));
    const reserved = this.#reservePublication();
    if (!reserved.ok) return reserved;
    this.#model = model;
    this.#definition = definition;
    this.#viewCapabilities = capabilities;
    this.#layout = layout;
    this.#projectionCache = null;
    this.#snapshot = createRevisionSnapshot(state.value, this.#snapshot.revision + 1);
    const committedSnapshot = this.#snapshot;
    this.#pendingViewAcceptance = pendingView;
    layout?.accept?.();
    this.#publish(this.#publication(committedSnapshot, commands, true));
    return chartOK(committedSnapshot);
  }

  #ready(expectedRevision: number): ChartResult<true> {
    if (this.#disposed) return disposedController();
    if (!Number.isSafeInteger(expectedRevision) || expectedRevision < 0 || expectedRevision !== this.#snapshot.revision) {
      return chartFail('transition-rejection', 'stale-revision', 'Expected Chart revision does not match.', {
        expectedRevision,
        currentRevision: this.#snapshot.revision,
      });
    }
    return chartOK(true);
  }

  #reservePublication(): ChartResult<true> {
    if (this.#drainingPublications && this.#publicationCount >= MAX_CHART_PUBLICATIONS_PER_DRAIN) {
      return chartFail(
        'resource-rejection',
        'chart-publication-ceiling-exceeded',
        'Chart synchronous publication cascade exceeds its record ceiling.',
        { maximumPublications: MAX_CHART_PUBLICATIONS_PER_DRAIN },
      );
    }
    this.#publicationCount += 1;
    return chartOK(true);
  }

  #publication(
    snapshot: RevisionSnapshot<ChartState<ID>>,
    commands: readonly ChartCommand<ID>[],
    notifySnapshot: boolean,
  ): ChartPublication<ID> {
    const publicationCommands = Object.freeze([...commands]);
    return Object.freeze({
      snapshot,
      commands: publicationCommands,
      notifySnapshot,
      snapshotListeners: notifySnapshot ? Object.freeze([...this.#snapshotListeners]) : EMPTY_SNAPSHOT_LISTENERS,
      commandListeners: publicationCommands.length === 0 ? EMPTY_COMMAND_LISTENERS : Object.freeze([...this.#listeners]),
    });
  }

  #publish(publication: ChartPublication<ID>): void {
    this.#publicationQueue.push(publication);
    if (this.#drainingPublications) return;
    this.#drainingPublications = true;
    let firstError: unknown;
    let hasError = false;
    try {
      while (this.#publicationHead < this.#publicationQueue.length) {
        const current = this.#publicationQueue[this.#publicationHead];
        this.#publicationHead += 1;
        if (current === undefined) continue;
        if (current.notifySnapshot) {
          for (const listener of current.snapshotListeners) {
            try { listener(current.snapshot); }
            catch (error) {
              if (!hasError) { hasError = true; firstError = error; }
            }
          }
        }
        for (const command of current.commands) {
          for (const listener of current.commandListeners) {
            try { listener(command); }
            catch (error) {
              if (!hasError) { hasError = true; firstError = error; }
            }
          }
        }
      }
    }
    finally {
      this.#publicationQueue.length = 0;
      this.#publicationHead = 0;
      this.#publicationCount = 0;
      this.#drainingPublications = false;
    }
    if (hasError) throw firstError;
  }
}

const EMPTY_SNAPSHOT_LISTENERS: readonly ((snapshot: RevisionSnapshot<ChartState<StableID>>) => void)[] = Object.freeze([]);

const EMPTY_COMMAND_LISTENERS: readonly ((command: ChartCommand<StableID>) => void)[] = Object.freeze([]);

interface ChartPublication<ID extends StableID> {
  readonly snapshot: RevisionSnapshot<ChartState<ID>>;
  readonly commands: readonly ChartCommand<ID>[];
  readonly notifySnapshot: boolean;
  readonly snapshotListeners: readonly ((snapshot: RevisionSnapshot<ChartState<ID>>) => void)[];
  readonly commandListeners: readonly ((command: ChartCommand<ID>) => void)[];
}

interface PendingViewPhase<ID extends StableID> {
  readonly axisID: ID;
  readonly phase: ChartViewPhase;
}

interface PendingViewAcceptance<ID extends StableID> {
  readonly previous: ChartState<ID>['view'];
  readonly proposed: ChartState<ID>['view'];
  readonly phases: readonly PendingViewPhase<ID>[];
  readonly requireDomainMatch: boolean;
}

function sameChartSelection<ID extends StableID>(
  left: import('./state.js').ChartSelection<ID>,
  right: import('./state.js').ChartSelection<ID> | undefined,
): boolean {
  if (right === undefined || left.type !== right.type) return false;
  if (left.type === 'axis-interval' && right.type === 'axis-interval') {
    return left.axisID === right.axisID && left.start === right.start && left.end === right.end;
  }
  if (left.type === 'domain-region' && right.type === 'domain-region') {
    return left.xAxisID === right.xAxisID && left.xStart === right.xStart && left.xEnd === right.xEnd
      && left.yAxisID === right.yAxisID && left.yStart === right.yStart && left.yEnd === right.yEnd;
  }
  if (left.type !== 'points' || right.type !== 'points' || left.ids.length !== right.ids.length) return false;
  for (let index = 0; index < left.ids.length; index += 1) if (left.ids[index] !== right.ids[index]) return false;
  return true;
}

function sameChartView<ID extends StableID>(left: ChartState<ID>['view'], right: ChartState<ID>['view']): boolean {
  if (left === right) return true;
  if (left === null || right === null || left.revision !== right.revision || left.axes.length !== right.axes.length) return false;
  for (let index = 0; index < left.axes.length; index += 1) {
    const a = left.axes[index];
    const b = right.axes[index];
    if (a === undefined || b === undefined || !sameChartAxisView(a, b)) return false;
  }
  return true;
}

function sameViewDomain<ID extends StableID>(left: ChartState<ID>['view'], right: ChartState<ID>['view']): boolean {
  if (left === right) return true;
  if (left === null || right === null || left.axes.length !== right.axes.length) return false;
  for (let index = 0; index < left.axes.length; index += 1) {
    const a = left.axes[index];
    const b = right.axes[index];
    if (a === undefined || b === undefined || !sameChartAxisDomain(a, b)) return false;
  }
  return true;
}

function changedViewPhases<ID extends StableID>(
  previous: ChartState<ID>['view'],
  next: NonNullable<ChartState<ID>['view']>,
  phase: ChartViewPhase,
): readonly PendingViewPhase<ID>[] {
  const previousAxes = new Map(previous?.axes.map((axis) => [axis.axisID, axis]) ?? []);
  const phases: PendingViewPhase<ID>[] = [];
  for (const axis of next.axes) {
    const prior = previousAxes.get(axis.axisID);
    if (prior === undefined || !sameChartAxisView(prior, axis)) phases.push(Object.freeze({ axisID: axis.axisID, phase }));
  }
  return Object.freeze(phases);
}

function sameChartAxisView<ID extends StableID>(
  left: NonNullable<ChartState<ID>['view']>['axes'][number],
  right: NonNullable<ChartState<ID>['view']>['axes'][number],
): boolean {
  return sameChartAxisDomain(left, right) && sameViewWindow(left.visible, right.visible)
    && left.followingEnd === right.followingEnd && left.revision === right.revision;
}

function sameChartAxisDomain<ID extends StableID>(
  left: NonNullable<ChartState<ID>['view']>['axes'][number],
  right: NonNullable<ChartState<ID>['view']>['axes'][number],
): boolean {
  if (left.axisID !== right.axisID || left.orientation !== right.orientation || left.scale !== right.scale
    || !sameViewWindow(left.base, right.base) || !sameViewWindow(left.initial ?? left.visible, right.initial ?? right.visible)
    || left.minimumSpan !== right.minimumSpan || left.maximumSpan !== right.maximumSpan || left.update !== right.update
    || !sameTrailingView(left.trailing, right.trailing)) return false;
  if (left.categories === undefined || right.categories === undefined) return left.categories === right.categories;
  if (left.categories.length !== right.categories.length) return false;
  for (let index = 0; index < left.categories.length; index += 1) if (left.categories[index] !== right.categories[index]) return false;
  return true;
}

function sameViewWindow(
  left: import('../../contract.js').ChartAxisViewWindow,
  right: import('../../contract.js').ChartAxisViewWindow,
): boolean {
  return left.kind === right.kind && (left.kind === 'continuous' && right.kind === 'continuous'
    ? left.minimum === right.minimum && left.maximum === right.maximum
    : left.kind === 'categorical' && right.kind === 'categorical' && left.start === right.start && left.end === right.end);
}

function sameCapabilities<ID extends StableID>(
  left: readonly ChartAxisViewCapability<ID>[],
  right: readonly ChartAxisViewCapability<ID>[],
): boolean {
  if (left.length !== right.length) return false;
  for (let index = 0; index < left.length; index += 1) {
    const a = left[index]; const b = right[index];
    if (a === undefined || b === undefined || a.axisID !== b.axisID || !sameCapabilityWindow(a.initial, b.initial)
      || a.minimumSpan !== b.minimumSpan || a.maximumSpan !== b.maximumSpan || a.update !== b.update
      || !sameTrailingView(a.trailing, b.trailing)) return false;
  }
  return true;
}

function sameCapabilityWindow(
  left: ChartAxisViewCapability['initial'],
  right: ChartAxisViewCapability['initial'],
): boolean {
  if (left === undefined || right === undefined) return left === right;
  return left.kind === right.kind && (left.kind === 'continuous' && right.kind === 'continuous'
    ? left.minimum === right.minimum && left.maximum === right.maximum
    : left.kind === 'categorical' && right.kind === 'categorical' && left.start === right.start && left.end === right.end);
}

interface ProjectionCache<ID extends StableID> {
  readonly request: ChartResult<ChartProjectionInput>;
  readonly generation: number;
  readonly width: number;
  readonly height: number;
  readonly devicePixelRatio: number | undefined;
  readonly maximumRepresentatives: number | undefined;
  readonly xScale: number;
  readonly xOffset: number;
  readonly yScale: number;
  readonly yOffset: number;
  readonly insetTop: number;
  readonly insetRight: number;
  readonly insetBottom: number;
  readonly insetLeft: number;
  readonly explicitInsets: boolean;
  readonly view: ChartProjectionInput['view'];
  readonly result: Readonly<{ ok: true; value: ChartProjection<ID> }>;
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
  };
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
    && cache.view === view;
}

function cacheSafeViewport(viewport: unknown): viewport is ChartProjectionInput['viewport'] {
  return viewport !== null && typeof viewport === 'object';
}

function projectPreparedLayout<ID extends StableID>(
  layout: PreparedChartLayout<ID>, model: ChartModelState<ID>, input: ChartProjectionInput,
): ChartResult<ChartProjection<ID>> {
  if (input.xScale !== undefined || input.yScale !== undefined || input.view !== undefined
    || input.viewTransform?.xScale !== 1 || input.viewTransform.yScale !== 1
    || input.viewTransform.xOffset !== 0 || input.viewTransform.yOffset !== 0) {
    return chartFail('construction', 'chart-projection-invalid', 'Prepared charts use their own layout axes and viewport.');
  }
  const { width, height, devicePixelRatio } = input.viewport;
  const { top, right, bottom, left } = input.insets ?? { top: 0, right: 0, bottom: 0, left: 0 };
  const plot = { x: left, y: top, width: width - left - right, height: height - top - bottom };
  if (![width, height, devicePixelRatio ?? 1, plot.width, plot.height].every((value) => Number.isFinite(Math.fround(value)) && Math.fround(value) > 0)
    || ![top, right, bottom, left].every((value) => Number.isFinite(value) && value >= 0)) {
    return chartFail('construction', 'chart-layout-invalid', 'Prepared chart insets must leave a finite positive plot.');
  }
  const maximum = input.maximumRepresentatives ?? DEFAULT_MAXIMUM_CHART_REPRESENTATIVES;
  if (!Number.isSafeInteger(maximum) || maximum < 0 || maximum > MAXIMUM_CHART_REPRESENTATIVES) {
    return chartFail('construction', 'chart-projection-invalid', 'Chart maximumRepresentatives must be within its supported range.');
  }
  const projected = layout.project(input.viewport, plot, maximum);
  if (!projected.ok) return projected;
  return chartOK(Object.freeze({ ...projected.value, generation: model.generation, viewport: Object.freeze({ ...input.viewport }), identities: model.identities }));
}

function preparedLayoutRequired<T>(): ChartResult<T> {
  return chartFail('transition-rejection', 'chart-patch-invalid', 'Use the source replacement operation for this prepared Chart layout.');
}

function validCacheInsets(insets: unknown): insets is ChartPlotInsets {
  return insets !== null && typeof insets === 'object';
}

function freezeCapabilities<ID extends StableID>(
  capabilities: readonly ChartAxisViewCapability<ID>[],
): readonly ChartAxisViewCapability<ID>[] {
  return Object.freeze(capabilities.map((capability) => {
    if (capability === null || typeof capability !== 'object') return capability;
    return Object.freeze({
      ...capability,
      ...(capability.initial === undefined ? {} : { initial: Object.freeze({ ...capability.initial }) }),
      ...(capability.trailing === undefined ? {} : { trailing: Object.freeze({ ...capability.trailing }) }),
    });
  }));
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
  });
}

function controlFlags<ID extends StableID>(values: ChartControlledValues<ID>): ChartControlFlags {
  return Object.freeze({
    activeDatum: own(values, 'activeDatum'),
    cursor: own(values, 'cursor'),
    selection: own(values, 'selection'),
    view: own(values, 'view'),
  });
}

function sameControlledShape<ID extends StableID>(values: ChartControlledValues<ID>, flags: ChartControlFlags): boolean {
  return own(values, 'activeDatum') === flags.activeDatum
    && own(values, 'cursor') === flags.cursor
    && own(values, 'selection') === flags.selection
    && own(values, 'view') === flags.view;
}

function own(value: object, key: PropertyKey): boolean { return Object.prototype.hasOwnProperty.call(value, key); }

function invalidController<T>(message: string): ChartResult<T> {
  return chartFail('construction', 'chart-controller-invalid', message);
}

function disposedController<T>(): ChartResult<T> {
  return chartFail('transition-rejection', 'chart-controller-disposed', 'Disposed Chart controller cannot be used.');
}

function revisionExhausted<T>(): ChartResult<T> {
  return chartFail('resource-rejection', 'revision-ceiling-reached', 'Chart revision is exhausted.');
}
