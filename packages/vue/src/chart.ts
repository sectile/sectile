import type { StableID } from '@sectile/core'
import type { RevisionSnapshot } from '@sectile/core/revision'
import type { UnitID } from '@sectile/core/units'
import {
  composeChartController,
  createChartController,
  type ChartController,
  type ChartControllerOptions,
  type ChartDefinitionReplacementOptions,
  type ChartReplacementOptions,
} from '@sectile/chart/controller'
import type {
  ChartAccessor,
  ChartAxisDomainInput,
  ChartAxisInputValue,
  ChartAxisSide,
  ChartAxisViewUpdateMode,
  ChartAxisViewWindow,
  ChartBarBody,
  ChartBarPlacement,
  ChartBoxSummary,
  ChartCategory,
  ChartHeatmapReduction,
  ChartLayerDefinition,
  ChartScatterSize,
  ChartTemporalValue,
  ChartTrailingViewWindow,
  ChartWaterfallRole,
  ChartViewState,
} from '@sectile/chart/contract'
import type { ChartDefinition, ChartDefinitionState, ResolvedChartLayer } from '@sectile/chart/definition'
import {
  chartBandFeature,
  chartBarFeature,
  chartBoxFeature,
  chartCandlestickFeature,
  chartHeatmapFeature,
  chartIntervalFeature,
  chartLineFeature,
  chartPieFeature,
  chartScatterFeature,
  chartViewFeature,
  chartWaterfallFeature,
  type ChartFeature,
} from '@sectile/chart/features'
import type {
  ChartCommand,
  ChartControlledValues,
  ChartEvent,
  ChartSelection,
  ChartState,
} from '@sectile/chart/interaction'
import type { ChartLimits, ChartModel, ChartPatch } from '@sectile/chart/model'
import type { ChartProjection } from '@sectile/chart/projection'
import type { ChartError, ChartResult } from '@sectile/chart/result'
import type { ChartScaleKind } from '@sectile/chart/scale'
import { reduceChartViewAction, type ChartAxisViewCapability, type ChartViewAction } from '@sectile/chart/view'
import type { ResolvedChartAxis } from '@sectile/chart/layout'
import {
  composeDOMChart,
  domChartGuidesFeature,
  domChartNavigationFeature,
  domChartRendererFeature,
  type DOMChartConnection,
  type DOMChartDragMode,
  type DOMChartFeature,
  type DOMChartNavigation,
  type DOMChartOptions,
  type DOMChartPointerNavigation,
  type DOMChartWheelMode,
  type DOMChartWheelModifier,
} from '@sectile/dom/chart'
import { useControlledStateInvariant } from './internal/controlled-state.js'
import { focusedElementOf } from './internal/focus.js'
import {
  computed,
  defineComponent,
  getCurrentScope,
  h,
  inject,
  nextTick,
  onBeforeUnmount,
  onMounted,
  onScopeDispose,
  provide,
  shallowRef,
  toValue,
  watch,
  type AllowedComponentProps,
  type ComponentCustomProps,
  type InjectionKey,
  type MaybeRefOrGetter,
  type PropType,
  type ShallowRef,
  type VNode,
  type VNodeChild,
  type VNodeProps,
} from 'vue'

export interface ChartWritableRef<T> { value: T }

export type ChartReactiveModel<ID extends StableID = StableID> = MaybeRefOrGetter<ChartModel<ID>>
export type ChartReactiveDefinition<ID extends StableID = StableID> = MaybeRefOrGetter<ChartDefinition<any, ID>>

interface UseChartStateOptions<ID extends StableID> {
  readonly limits?: ChartLimits
  readonly activeDatum?: ChartWritableRef<ID | null>
  readonly defaultActiveDatum?: ID | null
  readonly cursor?: ChartWritableRef<ID | null>
  readonly defaultCursor?: ID | null
  readonly selection?: ChartWritableRef<ChartSelection<ID>>
  readonly defaultSelection?: ChartSelection<ID>
  readonly view?: ChartWritableRef<ChartViewState<ID> | null>
  readonly defaultView?: ChartViewState<ID> | null
  readonly onActiveDatumChange?: (value: ID | null) => void
  readonly onCursorChange?: (value: ID | null) => void
  readonly onSelectionChange?: (value: ChartSelection<ID>) => void
  readonly onViewChange?: (value: ChartViewState<ID> | null) => void
  readonly onCommand?: (command: ChartCommand<ID>) => void
  /** Called with data or controlled values the chart refuses. Without it the error is thrown to Vue. */
  readonly onError?: (error: unknown) => void
}

export type UseChartOptions<ID extends StableID = StableID> = UseChartStateOptions<ID> & (
  | { readonly model: ChartReactiveModel<ID>; readonly definition?: never; readonly viewCapabilities?: never }
  | {
    readonly model?: never
    readonly definition: ChartReactiveDefinition<ID>
    readonly viewCapabilities?: MaybeRefOrGetter<readonly ChartAxisViewCapability<ID>[]>
  }
)

export interface UseChartResult<ID extends StableID = StableID> {
  readonly controller: ChartController<ID>
  readonly snapshot: ShallowRef<RevisionSnapshot<ChartState<ID>>>
  readonly projection: ShallowRef<ChartProjection<ID> | null>
  readonly connection: ShallowRef<DOMChartConnection<ID> | null>
  replaceModel(model: ChartModel<ID>, options?: ChartReplacementOptions<ID>): ChartResult<RevisionSnapshot<ChartState<ID>>>
  replaceDefinition<Datum>(
    definition: ChartDefinition<Datum, ID>,
    options?: ChartDefinitionReplacementOptions<ID>,
  ): ChartResult<RevisionSnapshot<ChartState<ID>>>
  applyPatch(patch: ChartPatch<ID>, options?: ChartReplacementOptions<ID>): ChartResult<RevisionSnapshot<ChartState<ID>>>
  dispatch(event: ChartEvent<ID>, expectedRevision?: number): ChartResult<{
    readonly snapshot: RevisionSnapshot<ChartState<ID>>
    readonly commands: readonly ChartCommand<ID>[]
  }>
  syncControlledValues(): ChartResult<RevisionSnapshot<ChartState<ID>>>
  dispose(): void
}

export interface ChartContext<ID extends StableID = StableID> {
  readonly controller: Readonly<ShallowRef<ChartController<ID> | null>>
  readonly snapshot: Readonly<ShallowRef<RevisionSnapshot<ChartState<ID>> | null>>
  dispatch(event: ChartEvent<ID>): ChartResult<RevisionSnapshot<ChartState<ID>> | null>
  applyPatch(patch: ChartPatch<ID>): ChartResult<RevisionSnapshot<ChartState<ID>> | null>
}

const NO_CAPABILITIES: readonly ChartAxisViewCapability<never>[] = Object.freeze([])

export function useChart<ID extends StableID>(options: UseChartOptions<ID>): UseChartResult<ID> {
  if (options === null || typeof options !== 'object') throw new TypeError('useChart options must be an object.')
  if ((options.model === undefined) === (options.definition === undefined)) {
    throw new TypeError('useChart requires exactly one model or declarative definition.')
  }
  assertControlledDefaults(options)
  const controlled = controlledValues(options)
  const source = options.definition === undefined
    ? { model: toValue(options.model as ChartReactiveModel<ID>) }
    : {
      definition: toValue(options.definition),
      viewCapabilities: toValue(options.viewCapabilities ?? NO_CAPABILITIES),
    }
  const controller = createChartController({
    ...source,
    ...(options.limits === undefined ? {} : { limits: options.limits }),
    ...defaultValues(options),
    ...(Object.keys(controlled).length === 0 ? {} : { controlled }),
  } as ChartControllerOptions<ID>)
  const binding = bindController(controller, options, true)
  // The data and the values its owner holds change together, so that neither is checked against the other's past.
  const stop = watch([
    () => toValue((options.model ?? options.definition) as MaybeRefOrGetter<object>),
    () => options.definition === undefined ? NO_CAPABILITIES : toValue(options.viewCapabilities ?? NO_CAPABILITIES),
    () => options.activeDatum?.value,
    () => options.cursor?.value,
    () => options.selection?.value,
    () => options.view?.value,
  ], ([data, capabilities], [previousData, previousCapabilities]) => {
    const values = controlledReplacement(controlledValues(options))
    const synced = data === previousData && capabilities === previousCapabilities ? binding.syncControlledValues()
      : options.definition === undefined ? binding.replaceModel(data as ChartModel<ID>, values)
        : binding.replaceDefinition(data as ChartDefinition<any, ID>, {
          viewCapabilities: capabilities as readonly ChartAxisViewCapability<ID>[], ...values,
        })
    if (synced.ok) return
    const error = refusal(synced.error)
    if (options.onError === undefined) throw error
    options.onError(error)
  }, { deep: false })
  const disposeBinding = binding.dispose
  const result = Object.freeze({
    ...binding,
    dispose(): void {
      stop()
      disposeBinding()
    },
  })
  if (getCurrentScope() !== undefined) onScopeDispose(result.dispose)
  return result
}

export interface ChartRootProps<ID extends StableID = StableID> {
  readonly limits?: ChartLimits
  readonly modelValue?: ChartSelection<ID>
  readonly defaultValue?: ChartSelection<ID>
  readonly activeDatum?: ID | null
  readonly defaultActiveDatum?: ID | null
  readonly cursor?: ID | null
  readonly defaultCursor?: ID | null
  readonly view?: ChartViewState<ID> | null
  readonly defaultView?: ChartViewState<ID> | null
  readonly patch?: ChartPatch<ID> | null
  readonly dom?: Omit<DOMChartOptions<ID>, 'root' | 'canvas' | 'controller' | 'navigation'>
  readonly onError?: (error: unknown) => void
}

export interface ChartRootSlotProps<ID extends StableID = StableID> {
  readonly controller: ChartController<ID> | null
  readonly snapshot: RevisionSnapshot<ChartState<ID>> | null
  readonly state: ChartState<ID> | null
  readonly projection: ChartProjection<ID> | null
  readonly definition: ChartDefinitionState<ID> | null
  readonly pointerNavigation: DOMChartPointerNavigation<ID> | null
}

export interface ChartDeclarationDiagnostics {
  readonly registeredRecords: number
  readonly publications: number
  readonly readRecords: number
}

export type ChartRootPublicProps<ID extends StableID = StableID> = ChartRootProps<ID>
  & VNodeProps & AllowedComponentProps & ComponentCustomProps & {
    readonly 'onUpdate:modelValue'?: (value: ChartSelection<ID>) => unknown
    readonly 'onUpdate:activeDatum'?: (value: ID | null) => unknown
    readonly 'onUpdate:cursor'?: (value: ID | null) => unknown
    readonly 'onUpdate:view'?: (value: ChartViewState<ID> | null) => unknown
    readonly onCommand?: (command: ChartCommand<ID>) => unknown
  }

export interface ChartRootComponent {
  new <ID extends StableID = StableID>(props: ChartRootPublicProps<ID>): {
    $props: ChartRootPublicProps<ID>
    $slots: { default?: (props: ChartRootSlotProps<ID>) => VNodeChild }
    readonly controller: ShallowRef<ChartController<ID> | null>
    getDeclarationDiagnostics(): ChartDeclarationDiagnostics
    refresh(): void
  }
}

interface AssembledChart<ID extends StableID> {
  readonly definition: ChartDefinition<any, ID>
  readonly viewCapabilities: readonly ChartAxisViewCapability<ID>[]
  readonly navigation: DOMChartNavigation<ID>
  /** What the declarations need of the controller and of the page. */
  readonly features: readonly ChartFeature[]
  readonly domFeatures: readonly DOMChartFeature[]
}

type DeclarationKind = 'coordinate' | 'axis' | 'layer' | 'view' | 'navigation' | 'controls'

/**
 * What a declaration needs of the chart. The component that makes the declaration brings it, so a chart carries the
 * code of the components it is made of and no other.
 */
interface DeclarationFeatures {
  readonly chart?: ChartFeature
  readonly dom?: DOMChartFeature
}

interface DeclarationRecord {
  readonly token: number
  readonly kind: DeclarationKind
  readonly read: () => unknown
  readonly features: DeclarationFeatures
}

class ChartDeclarations<ID extends StableID> {
  readonly #records = new Map<number, DeclarationRecord>()
  readonly #publish: (value: AssembledChart<ID>) => void
  readonly #report: (error: unknown) => void
  readonly #allowEmpty: boolean
  #token = 0
  #scheduled = false
  #active = true
  #publications = 0
  #readRecords = 0

  public constructor(publish: (value: AssembledChart<ID>) => void, report: (error: unknown) => void, allowEmpty: boolean) {
    this.#publish = publish
    this.#report = report
    this.#allowEmpty = allowEmpty
  }

  /** Whether a changed definition is about to be published. */
  public get scheduled(): boolean { return this.#scheduled }

  public register(
    kind: DeclarationKind, read: () => unknown, features: DeclarationFeatures = {},
  ): { readonly touch: () => void; readonly dispose: () => void } {
    const token = ++this.#token
    this.#records.set(token, { token, kind, read, features })
    this.schedule()
    let active = true
    return Object.freeze({
      touch: (): void => { if (active) this.schedule() },
      dispose: (): void => {
        if (!active) return
        active = false
        this.#records.delete(token)
        this.schedule()
      },
    })
  }

  public publishNow(): void {
    if (!this.#active) return
    this.#scheduled = false
    if (this.#allowEmpty && this.#records.size === 0 && this.#publications === 0) return
    this.#publish(this.assemble())
    this.#publications += 1
  }

  public getDiagnostics(): ChartDeclarationDiagnostics {
    return Object.freeze({
      registeredRecords: this.#records.size,
      publications: this.#publications,
      readRecords: this.#readRecords,
    })
  }

  public schedule(): void {
    if (!this.#active || this.#scheduled) return
    this.#scheduled = true
    void nextTick(() => {
      if (!this.#scheduled) return
      try { this.publishNow() } catch (error) { this.#report(error) }
    })
  }

  public assemble(): AssembledChart<ID> {
    const records = [...this.#records.values()].sort((left, right) => left.token - right.token)
    this.#readRecords = records.length
    const coordinates = records.filter((record) => record.kind === 'coordinate')
    if (coordinates.length !== 1) throw new TypeError('ChartRoot requires exactly one ChartCartesian or ChartRadial coordinate.')
    const coordinate = coordinates[0]?.read() as { readonly kind: 'cartesian' | 'radial' }
    const axes = records.filter((record) => record.kind === 'axis').map((record) => record.read())
    const layers = records.filter((record) => record.kind === 'layer').map((record) => record.read())
    const capabilities = records.filter((record) => record.kind === 'view').map((record) => record.read()) as ChartAxisViewCapability<ID>[]
    const navigationRecords = records.filter((record) => record.kind === 'navigation')
    if (navigationRecords.length > 1) throw new TypeError('ChartRoot accepts at most one ChartNavigation declaration.')
    const controls = records.filter((record) => record.kind === 'controls').map((record) => record.read()) as Array<'built-in' | 'external'>
    const navigation = navigationRecords[0]?.read() as DOMChartNavigation<ID> | undefined
    const alternative = controls.includes('built-in') ? 'built-in' : controls.includes('external') ? 'external' : undefined
    if (navigation !== undefined && ((navigation.drag ?? 'none') !== 'none' || navigation.pinch === true) && alternative === undefined) {
      throw new TypeError('Chart direct gestures require ChartViewControls or ChartExternalViewControls.')
    }
    return Object.freeze({
      definition: Object.freeze({
        coordinate: coordinate.kind === 'cartesian'
          ? Object.freeze({ kind: 'cartesian' as const, axes: Object.freeze(axes) })
          : Object.freeze({ kind: 'radial' as const }),
        layers: Object.freeze(layers),
      }) as ChartDefinition<any, ID>,
      viewCapabilities: Object.freeze(capabilities),
      navigation: Object.freeze({ ...(navigation ?? {}), ...(alternative === undefined ? {} : { controlAlternative: alternative }) }),
      features: Object.freeze([...new Set(records.flatMap(({ features }) => features.chart ?? []))]),
      domFeatures: Object.freeze([...new Set(records.flatMap(({ features }) => features.dom ?? []))]),
    })
  }

  public dispose(): void {
    if (!this.#active) return
    this.#active = false
    this.#scheduled = false
    this.#records.clear()
  }
}

interface InternalChartContext<ID extends StableID> {
  readonly declarations: ChartDeclarations<ID>
  readonly controller: ShallowRef<ChartController<ID> | null>
  /** The current view. Controls follow it alone, not every pointer or cursor change in the snapshot. */
  readonly view: Readonly<ShallowRef<ChartViewState<ID> | null>>
  /** Takes the canvas the chart is drawn on, and what the component that shows it brings to draw with. */
  setCanvas(element: HTMLCanvasElement | null, features: readonly DOMChartFeature[]): void
  isAxisPointerOwned(axis: ID): boolean
  dispatchViewControl(event: Extract<ChartEvent<ID>, { axisID: ID }>): void
}

interface ChartOwnerContext<ID extends StableID> {
  readonly controller: Readonly<ShallowRef<ChartController<ID>>>
}

const chartKey: InjectionKey<InternalChartContext<StableID>> = Symbol('SectileChart')
const chartPublicKey: InjectionKey<ChartContext<StableID>> = Symbol('SectileChartPublic')
const chartOwnerKey: InjectionKey<ChartOwnerContext<StableID>> = Symbol('SectileChartOwner')
const chartAxisKey: InjectionKey<ShallowRef<StableID>> = Symbol('SectileChartAxis')
const chartControlAxisKey: InjectionKey<ShallowRef<StableID>> = Symbol('SectileChartControlAxis')

function useInternalChart<ID extends StableID = StableID>(): InternalChartContext<ID> {
  const context = inject(chartKey)
  if (context === undefined) throw new TypeError('Chart component must be used inside ChartRoot.')
  return context as unknown as InternalChartContext<ID>
}

export function useChartContext<ID extends StableID = StableID>(): ChartContext<ID> {
  const context = inject(chartPublicKey)
  if (context === undefined) throw new TypeError('useChartContext must be used inside ChartRoot or ChartProvider.')
  return context as unknown as ChartContext<ID>
}

export interface ChartProviderProps<ID extends StableID = StableID> {
  readonly controller: ChartController<ID>
}

export interface ChartProviderSlotProps<ID extends StableID = StableID> {
  readonly controller: ChartController<ID>
  readonly snapshot: RevisionSnapshot<ChartState<ID>>
  readonly state: ChartState<ID>
  readonly definition: ChartDefinitionState<ID> | null
}

export interface ChartProviderComponent {
  new <ID extends StableID = StableID>(props: ChartProviderProps<ID>): {
    $props: ChartProviderProps<ID>
    $slots: { default?: (props: ChartProviderSlotProps<ID>) => VNodeChild }
  }
}

const ChartProviderRuntime = /* @__PURE__ */ defineComponent({
  name: 'SectileChartProvider',
  props: { controller: { type: Object as PropType<ChartController>, required: true } },
  setup(props, { slots }) {
    const controller = shallowRef(props.controller as ChartController<StableID>)
    const snapshot = shallowRef(controller.value.getSnapshot())
    const unsubscribe = controller.value.subscribeSnapshots((next) => { snapshot.value = next })
    const owner: ChartOwnerContext<StableID> = Object.freeze({ controller })
    const context: ChartContext<StableID> = Object.freeze({
      controller,
      snapshot,
      dispatch(event: ChartEvent<StableID>): ChartResult<RevisionSnapshot<ChartState<StableID>> | null> {
        const result = controller.value.dispatch(event)
        return result.ok ? Object.freeze({ ok: true as const, value: result.value.snapshot }) : result
      },
      applyPatch(patch: ChartPatch<StableID>): ChartResult<RevisionSnapshot<ChartState<StableID>> | null> {
        return controller.value.applyPatch(patch)
      },
    })
    provide(chartOwnerKey, owner)
    provide(chartPublicKey, context)
    onScopeDispose(unsubscribe)
    return (): VNodeChild => slots['default']?.({
      controller: controller.value,
      snapshot: snapshot.value,
      state: snapshot.value.state,
      definition: controller.value.getDefinition(),
    }) ?? null
  },
})

export const ChartProvider = ChartProviderRuntime as unknown as ChartProviderComponent

export type ChartSelectorFunction<ID extends StableID, Selected> = (state: ChartState<ID> | null) => Selected
export type ChartLayerSelectorFunction<ID extends StableID, Selected> = (layer: ResolvedChartLayer<ID> | null) => Selected
export type ChartAxisSelectorFunction<ID extends StableID, Selected> = (axis: ResolvedChartAxis<ID> | null) => Selected
export interface ChartSelectorOptions<Selected> { readonly equals?: (previous: Selected, next: Selected) => boolean }

export function useChartSelector<ID extends StableID, Selected>(
  selector: ChartSelectorFunction<ID, Selected>,
  options: ChartSelectorOptions<Selected> = {},
): Readonly<ShallowRef<Selected>> {
  const context = useChartContext<ID>()
  return useChartContextSelector(context, () => selector(context.snapshot.value?.state ?? null), options.equals)
}

export function useChartLayerSelector<ID extends StableID, Selected>(
  id: ID,
  selector: ChartLayerSelectorFunction<ID, Selected>,
  options: ChartSelectorOptions<Selected> = {},
): Readonly<ShallowRef<Selected>> {
  const context = useChartContext<ID>()
  return useChartContextSelector(context, () => {
    const layers = context.controller.value?.getDefinition()?.layers
    return selector(layers?.find((layer) => layer.id === id) ?? null)
  }, options.equals)
}

export function useChartAxisSelector<ID extends StableID, Selected>(
  id: ID,
  selector: ChartAxisSelectorFunction<ID, Selected>,
  options: ChartSelectorOptions<Selected> = {},
): Readonly<ShallowRef<Selected>> {
  const context = useChartContext<ID>()
  return useChartContextSelector(context, () => {
    const axes = context.controller.value?.getDefinition()?.axes
    return selector(axes?.find((axis) => axis.id === id) ?? null)
  }, options.equals)
}

function useChartContextSelector<Selected>(
  context: ChartContext,
  read: () => Selected,
  equals: (previous: Selected, next: Selected) => boolean = Object.is,
): Readonly<ShallowRef<Selected>> {
  const selected = shallowRef(read()) as ShallowRef<Selected>
  const stop = watch([context.controller, context.snapshot], () => {
    const next = read()
    if (!equals(selected.value, next)) selected.value = next
  }, { deep: false, flush: 'sync' })
  onScopeDispose(stop)
  return selected
}

const ChartRootRuntime = /* @__PURE__ */ defineComponent({
  name: 'SectileChartRoot',
  inheritAttrs: false,
  props: {
    limits: { type: Object as PropType<ChartLimits>, default: undefined },
    modelValue: { type: Object as PropType<ChartSelection>, default: undefined },
    defaultValue: { type: Object as PropType<ChartSelection>, default: undefined },
    activeDatum: { type: [String, Number] as PropType<StableID | null>, default: undefined },
    defaultActiveDatum: { type: [String, Number] as PropType<StableID | null>, default: undefined },
    cursor: { type: [String, Number] as PropType<StableID | null>, default: undefined },
    defaultCursor: { type: [String, Number] as PropType<StableID | null>, default: undefined },
    view: { type: Object as PropType<ChartViewState | null>, default: undefined },
    defaultView: { type: Object as PropType<ChartViewState | null>, default: undefined },
    patch: { type: Object as PropType<ChartPatch>, default: undefined },
    dom: { type: Object as PropType<Omit<DOMChartOptions, 'root' | 'canvas' | 'controller' | 'navigation'>>, default: undefined },
    onError: { type: Function as PropType<(error: unknown) => void>, default: undefined },
  },
  emits: {
    'update:modelValue': (_value: ChartSelection): boolean => true,
    'update:activeDatum': (_value: StableID | null): boolean => true,
    'update:cursor': (_value: StableID | null): boolean => true,
    'update:view': (_value: ChartViewState | null): boolean => true,
    command: (_command: ChartCommand): boolean => true,
  },
  setup(props, { attrs, emit, expose, slots }) {
    assertRootControlledDefaults(props)
    const ownerContext = inject(chartOwnerKey, undefined)
    const ownsController = ownerContext === undefined
    const root = shallowRef<HTMLElement | null>(null)
    const canvas = shallowRef<HTMLCanvasElement | null>(null)
    let canvasFeatures: readonly DOMChartFeature[] = []
    const controller = shallowRef<ChartController | null>(ownerContext?.controller.value ?? null)
    const snapshot = shallowRef<RevisionSnapshot<ChartState> | null>(controller.value?.getSnapshot() ?? null)
    const projection = shallowRef<ChartProjection | null>(null)
    const pointerNavigation = shallowRef<DOMChartPointerNavigation | null>(null)
    const connection = shallowRef<DOMChartConnection | null>(null)
    let assembled: AssembledChart<StableID> | null = null
    let attemptedNavigation: DOMChartNavigation | undefined
    let unsubscribeCommands: (() => void) | null = null
    let unsubscribeSnapshots: (() => void) | null = null
    let previousState: ChartState | null = snapshot.value?.state ?? null
    let mounted = false
    const controlled = Object.freeze({
      activeDatum: useControlledStateInvariant('ChartRoot', 'activeDatum', () => props.activeDatum),
      cursor: useControlledStateInvariant('ChartRoot', 'cursor', () => props.cursor),
      selection: useControlledStateInvariant('ChartRoot', 'modelValue', () => props.modelValue),
      view: useControlledStateInvariant('ChartRoot', 'view', () => props.view),
    })

    const report = (error: unknown): void => {
      if (props.onError !== undefined) props.onError(error)
      else throw error
    }
    const publishSnapshot = (): void => {
      const owner = controller.value
      if (owner === null) return
      const current = owner.getSnapshot()
      if (snapshot.value === current) return
      const prior = previousState
      snapshot.value = current
      previousState = current.state
      if (prior === null) return
      let failure: readonly [unknown] | undefined
      if (!controlled.activeDatum && prior.activeDatum !== current.state.activeDatum) {
        try { emit('update:activeDatum', current.state.activeDatum) }
        catch (error) { failure ??= [error] }
      }
      if (!controlled.cursor && prior.cursor !== current.state.cursor) {
        try { emit('update:cursor', current.state.cursor) }
        catch (error) { failure ??= [error] }
      }
      if (!controlled.selection && prior.selection !== current.state.selection) {
        try { emit('update:modelValue', current.state.selection) }
        catch (error) { failure ??= [error] }
      }
      if (!controlled.view && prior.view !== current.state.view) {
        try { emit('update:view', current.state.view) }
        catch (error) { failure ??= [error] }
      }
      if (failure !== undefined) throw failure[0]
    }
    const publishRootCommand = (command: ChartCommand): void => { emit('command', command) }
    const publishRootProposal = (command: ChartCommand): void => {
      if (command.type === 'active-change-requested') emit('update:activeDatum', command.id)
      else if (command.type === 'cursor-change-requested') emit('update:cursor', command.id)
      else if (command.type === 'selection-change-requested') emit('update:modelValue', command.selection)
      else if (command.type === 'view-change-requested') emit('update:view', command.view)
    }
    const onCommand = (command: ChartCommand): void => {
      publishVueChartCommand(command, publishSnapshot, publishRootCommand, publishRootProposal)
    }
    const connect = (): void => {
      const owner = controller.value
      if (!mounted || owner === null || root.value === null || canvas.value === null || connection.value !== null) return
      const dom = props.dom ?? {}
      try {
        connection.value = composeDOMChart({
          ...dom,
          root: root.value,
          canvas: canvas.value,
          controller: owner,
          features: [...canvasFeatures, ...assembled?.domFeatures ?? []],
          ...(assembled === null ? {} : { navigation: assembled.navigation }),
          onCommand: (command: ChartCommand) => { dom.onCommand?.(command) },
          onProjectionChange: (next) => { projection.value = next; dom.onProjectionChange?.(next) },
          onPointerNavigationChange: (next) => {
            pointerNavigation.value = next
            props.dom?.onPointerNavigationChange?.(next)
          },
          onProjectionError: (projectionError: ChartError) => {
            let failure: readonly [unknown] | undefined
            try { dom.onProjectionError?.(projectionError) }
            catch (error) { failure ??= [error] }
            try { report(projectionError) }
            catch (error) { failure ??= [error] }
            if (failure !== undefined) throw failure[0]
          },
        })
        attemptedNavigation = assembled?.navigation
        projection.value = connection.value.getProjection()
      } catch (error) { report(error) }
    }
    const heldValues = (): ChartControlledValues<StableID> => Object.freeze({
      ...(controlled.activeDatum ? { activeDatum: props.activeDatum ?? null } : {}),
      ...(controlled.cursor ? { cursor: props.cursor ?? null } : {}),
      ...(controlled.selection ? { selection: props.modelValue as ChartSelection } : {}),
      ...(controlled.view ? { view: props.view ?? null } : {}),
    })
    // Values the present data has no place for. They are reported unless the data that changes with them brings it.
    const refused = shallowRef<TypeError | null>(null)
    const open = (owner: ChartController<StableID>): void => {
      controller.value = owner
      snapshot.value = owner.getSnapshot()
      previousState = snapshot.value.state
      unsubscribeCommands = owner.subscribeCommands(onCommand)
      unsubscribeSnapshots = owner.subscribeSnapshots(() => { publishSnapshot() })
      void nextTick(connect)
    }
    const create = (next: AssembledChart<StableID>): ChartController<StableID> => {
      const initialValues = Object.freeze({
        ...(!controlled.activeDatum && props.defaultActiveDatum !== undefined ? { activeDatum: props.defaultActiveDatum } : {}),
        ...(!controlled.cursor && props.defaultCursor !== undefined ? { cursor: props.defaultCursor } : {}),
        ...(!controlled.selection && props.defaultValue !== undefined ? { selection: props.defaultValue } : {}),
        ...(!controlled.view && props.defaultView !== undefined ? { view: props.defaultView } : {}),
      })
      return composeChartController({
        definition: next.definition,
        viewCapabilities: next.viewCapabilities,
        features: next.features,
        ...(props.limits === undefined ? {} : { limits: props.limits }),
        ...controlledReplacement(heldValues()),
        ...(Object.keys(initialValues).length === 0 ? {} : { initialValues }),
      })
    }
    const publishDefinition = (next: AssembledChart<StableID>): void => {
      assembled = next
      if (!mounted) return
      const owner = controller.value
      if (owner === null) {
        // The first definition the chart accepts opens it, also when an earlier one was refused.
        if (ownsController) open(create(next))
        return
      }
      refused.value = null
      const replaced = owner.replaceDefinition(next.definition, {
        viewCapabilities: next.viewCapabilities, features: next.features, ...controlledReplacement(heldValues()),
      })
      if (!replaced.ok) { report(refusal(replaced.error)); return }
      publishSnapshot()
      if (unsubscribeSnapshots === null) { open(owner); return }
      const chart = connection.value
      if (chart === null || (attemptedNavigation !== undefined && sameNavigation(attemptedNavigation, next.navigation))) return
      attemptedNavigation = next.navigation
      const navigation = chart.setNavigation(next.navigation, { features: next.domFeatures })
      if (!navigation.ok) report(refusal(navigation.error))
    }
    // Between updates nothing of Vue is on the stack. Reported from a watcher, an error nobody takes goes where
    // Vue sends the errors of this component.
    const raised = shallowRef<{ readonly error: unknown } | null>(null)
    const raise = (error: unknown): void => { raised.value = { error } }
    watch(raised, (value) => {
      if (value === null) return
      raised.value = null
      report(value.error)
    }, { flush: 'sync' })
    const declarations = new ChartDeclarations<StableID>(publishDefinition, raise, !ownsController)
    const isAxisPointerOwned = (axis: StableID): boolean => pointerNavigation.value?.axes.includes(axis) === true
    const context: InternalChartContext<StableID> = Object.freeze({
      declarations,
      controller,
      view: computed(() => snapshot.value?.state.view ?? null),
      setCanvas(element: HTMLCanvasElement | null, features: readonly DOMChartFeature[]): void {
        canvas.value = element
        canvasFeatures = features
      },
      isAxisPointerOwned,
      dispatchViewControl(event: Extract<ChartEvent<StableID>, { axisID: StableID }>): void {
        if (isAxisPointerOwned(event.axisID)) return
        const result = controller.value?.dispatch(event)
        if (result !== undefined && !result.ok) report(refusal(result.error))
        publishSnapshot()
      },
    })
    provide(chartKey, context)
    const publicContext: ChartContext<StableID> = Object.freeze({
      controller,
      snapshot,
      dispatch(event: ChartEvent<StableID>): ChartResult<RevisionSnapshot<ChartState<StableID>> | null> {
        const result = controller.value?.dispatch(event)
        if (result === undefined) return Object.freeze({ ok: true as const, value: null })
        publishSnapshot()
        return result.ok ? Object.freeze({ ok: true as const, value: result.value.snapshot }) : result
      },
      applyPatch(patch: ChartPatch<StableID>): ChartResult<RevisionSnapshot<ChartState<StableID>> | null> {
        const result = controller.value?.applyPatch(patch)
        if (result === undefined) return Object.freeze({ ok: true as const, value: null })
        publishSnapshot()
        return result
      },
    })
    provide(chartPublicKey, publicContext)

    const syncControlled = (): void => {
      const owner = controller.value
      if (owner === null) return
      const result = owner.syncControlledValues(heldValues())
      publishSnapshot()
      const error = refused.value = result.ok ? null : refusal(result.error)
      if (error === null) return
      // The layers hand in their data later in this update, and their definition is published with these values.
      void nextTick(() => {
        if (mounted && refused.value === error && !declarations.scheduled) raise(error)
      })
    }
    watch([() => props.activeDatum, () => props.cursor, () => props.modelValue, () => props.view], syncControlled, { deep: false })
    watch(() => props.patch, (patch) => {
      if (patch === null || patch === undefined || controller.value === null) return
      const result = controller.value.applyPatch(patch, controlledReplacement(heldValues()))
      if (result.ok) refused.value = null
      publishSnapshot()
      if (!result.ok) report(refusal(result.error))
    }, { deep: false })
    watch(() => props.dom?.accessibilityLabel, (label) => {
      connection.value?.setAccessibilityLabel(label)
    }, { flush: 'post' })
    watch(() => props.dom?.cursorDescription, (elementID) => {
      const result = connection.value?.setCursorDescription(elementID)
      if (result && !result.ok) report(refusal(result.error))
    }, { flush: 'post' })
    watch(() => props.dom?.renderStyle, (style) => {
      const result = connection.value?.setRenderStyle(style ?? {})
      if (result && !result.ok) report(refusal(result.error))
    }, { deep: false, flush: 'post' })

    onMounted(() => {
      mounted = true
      try {
        declarations.publishNow()
        // A chart with declarations of its own opens with the first definition that is accepted.
        if (ownerContext === undefined || assembled !== null) return
        const borrowed = ownerContext.controller.value
        const values = heldValues()
        if (Object.keys(values).length !== 0) {
          const synced = borrowed.syncControlledValues(values)
          if (!synced.ok) throw refusal(synced.error)
        }
        open(borrowed)
      } catch (error) { report(error) }
    })
    onBeforeUnmount(() => {
      mounted = false
      declarations.dispose()
      try { connection.value?.disconnect() }
      finally {
        connection.value = null
        unsubscribeCommands?.()
        unsubscribeCommands = null
        unsubscribeSnapshots?.()
        unsubscribeSnapshots = null
        if (ownsController) controller.value?.dispose()
        controller.value = null
      }
    })
    expose({
      controller,
      getDeclarationDiagnostics: () => declarations.getDiagnostics(),
      refresh: () => connection.value?.refresh(),
    })

    return (): VNodeChild => h('div', {
      // Server output names the region before the DOM connection adds its interactive semantics.
      role: 'region',
      'aria-label': props.dom?.accessibilityLabel,
      ...attrs,
      ref: (element: unknown) => { root.value = element as HTMLElement | null },
      'data-scope': 'chart',
      'data-part': 'root',
    }, slots['default']?.({
      controller: controller.value,
      snapshot: snapshot.value,
      state: snapshot.value?.state ?? null,
      projection: projection.value,
      definition: controller.value?.getDefinition() ?? null,
      pointerNavigation: pointerNavigation.value,
    }))
  },
})

export const ChartRoot = ChartRootRuntime as unknown as ChartRootComponent

const coordinateProps = {}

export const ChartCartesian = /* @__PURE__ */ defineComponent({
  name: 'SectileChartCartesian', props: coordinateProps,
  setup(_props, { slots }) {
    const context = useInternalChart()
    const record = context.declarations.register('coordinate', () => Object.freeze({ kind: 'cartesian' as const }))
    onBeforeUnmount(record.dispose)
    return (): VNodeChild => slots['default']?.() ?? null
  },
})

export const ChartRadial = /* @__PURE__ */ defineComponent({
  name: 'SectileChartRadial', props: coordinateProps,
  setup(_props, { slots }) {
    const context = useInternalChart()
    const record = context.declarations.register('coordinate', () => Object.freeze({ kind: 'radial' as const }))
    onBeforeUnmount(record.dispose)
    return (): VNodeChild => slots['default']?.() ?? null
  },
})

export interface ChartAxisProps<ID extends StableID = StableID> {
  readonly id: ID
  readonly scale?: ChartScaleKind
  /** Categories that are moments: a slot for each one, in order, and none for the time in between. */
  readonly categories?: 'temporal'
  readonly domain?: ChartAxisDomainInput
  readonly field?: string
  readonly getValue?: ChartAccessor<any, ChartAxisInputValue>
  readonly ticks?: number
  readonly label?: string
  readonly unit?: UnitID
}

export interface ChartYAxisProps<ID extends StableID = StableID> extends ChartAxisProps<ID> {
  readonly side?: ChartAxisSide
}

const axisProps = {
  id: { type: [String, Number] as PropType<StableID>, required: true },
  scale: { type: String as PropType<ChartScaleKind>, default: 'linear' },
  categories: { type: String as PropType<'temporal'>, default: undefined },
  domain: { type: [String, Object] as PropType<ChartAxisDomainInput>, default: 'auto' },
  field: { type: String, default: undefined },
  getValue: { type: Function as PropType<ChartAccessor<any, ChartAxisInputValue>>, default: undefined },
  ticks: { type: Number, default: undefined },
  label: { type: String, default: undefined },
  unit: { type: String as PropType<UnitID>, default: undefined },
}

function axisComponent(orientation: 'x' | 'y') {
  return defineComponent({
    name: orientation === 'x' ? 'SectileChartXAxis' : 'SectileChartYAxis',
    props: { ...axisProps, ...(orientation === 'y' ? { side: { type: String as PropType<ChartAxisSide>, default: undefined } } : {}) },
    setup(props, { slots }) {
      const context = useInternalChart()
      const axis = shallowRef(props.id as StableID)
      provide(chartAxisKey, axis)
      const value = shallowRef(axisDefinition(props, orientation))
      const record = context.declarations.register('axis', () => value.value)
      watch(() => [props.id, props.scale, props.categories, props.domain, props.field, props.getValue, props.ticks, props.label, props.unit, props.side] as const, () => {
        axis.value = props.id as StableID
        value.value = axisDefinition(props, orientation); record.touch()
      }, { deep: false, flush: 'post' })
      onBeforeUnmount(record.dispose)
      return (): VNodeChild => slots['default']?.() ?? null
    },
  })
}

export const ChartXAxis = /* @__PURE__ */ axisComponent('x') as unknown as GenericSemanticComponent<ChartAxisProps>
export const ChartYAxis = /* @__PURE__ */ axisComponent('y') as unknown as GenericSemanticComponent<ChartYAxisProps>

function axisDefinition(props: Record<string, unknown>, orientation: 'x' | 'y'): object {
  return defined({
    id: props['id'], orientation, scale: props['scale'], categories: props['categories'], domain: props['domain'], field: props['field'],
    getValue: props['getValue'], ticks: props['ticks'], label: props['label'], unit: props['unit'], side: props['side'],
  })
}

interface GenericSemanticComponent<Props> {
  new <ID extends StableID = StableID>(props: Props & { readonly id: ID } & VNodeProps & AllowedComponentProps & ComponentCustomProps): { $props: Props & { readonly id: ID } }
}

interface ChartLayerBaseProps<Datum, ID extends StableID> {
  readonly id: ID
  readonly data: readonly Datum[]
  readonly getID?: ChartAccessor<Datum, ID>
  readonly label?: string
}

export interface ChartCartesianLayerProps<Datum = unknown, ID extends StableID = StableID> extends ChartLayerBaseProps<Datum, ID> {
  readonly xAxis: ID
  readonly yAxis: ID
  readonly getX?: ChartAccessor<Datum, ChartAxisInputValue>
  readonly getY?: ChartAccessor<Datum, ChartAxisInputValue>
}

export interface ChartScatterProps<Datum = unknown, ID extends StableID = StableID> extends ChartCartesianLayerProps<Datum, ID> {
  readonly projection?: 'raw' | 'density'
  readonly size?: ChartScatterSize<Datum>
}

export interface ChartBandProps<Datum = unknown, ID extends StableID = StableID> extends Omit<ChartCartesianLayerProps<Datum, ID>, 'getY'> {
  readonly getLower?: ChartAccessor<Datum, number | null>
  readonly getUpper?: ChartAccessor<Datum, number | null>
}

export interface ChartBoxPlotProps<Datum = unknown, ID extends StableID = StableID> extends Omit<ChartCartesianLayerProps<Datum, ID>, 'getY'> {
  readonly getSummary?: ChartAccessor<Datum, ChartBoxSummary>
}

export interface ChartCandlestickProps<Datum = unknown, ID extends StableID = StableID> extends Omit<ChartCartesianLayerProps<Datum, ID>, 'getY'> {
  readonly getOpen?: ChartAccessor<Datum, number>
  readonly getHigh?: ChartAccessor<Datum, number>
  readonly getLow?: ChartAccessor<Datum, number>
  readonly getClose?: ChartAccessor<Datum, number>
  readonly body?: { readonly ratio?: number; readonly maximum?: number }
}

export interface ChartLineProps<Datum = unknown, ID extends StableID = StableID> extends Omit<ChartCartesianLayerProps<Datum, ID>, 'getY'> {
  readonly getY?: ChartAccessor<Datum, ChartAxisInputValue | null>
  readonly missing?: 'break'
  readonly interpolation?: 'linear' | 'step-after'
}

export interface ChartBarProps<Datum = unknown, ID extends StableID = StableID> extends ChartCartesianLayerProps<Datum, ID> {
  readonly orientation?: 'vertical' | 'horizontal'
  readonly placement?: ChartBarPlacement
  /** The thickness of the bars inside their slots, and the room between bars that share a category. */
  readonly body?: ChartBarBody
}

export interface ChartIntervalProps<Datum = unknown, ID extends StableID = StableID>
  extends Omit<ChartCartesianLayerProps<Datum, ID>, 'getX' | 'getY'> {
  readonly getStart?: ChartAccessor<Datum, ChartTemporalValue>
  readonly getEnd?: ChartAccessor<Datum, ChartTemporalValue>
  readonly getLane?: ChartAccessor<Datum, ChartCategory>
}

export interface ChartWaterfallProps<Datum = unknown, ID extends StableID = StableID>
  extends Omit<ChartCartesianLayerProps<Datum, ID>, 'getX' | 'getY'> {
  readonly openingValue: number
  readonly getCategory?: ChartAccessor<Datum, ChartCategory>
  readonly getRole?: ChartAccessor<Datum, ChartWaterfallRole>
  readonly getDelta?: ChartAccessor<Datum, number>
}

export interface ChartHeatmapProps<Datum = unknown, ID extends StableID = StableID> extends ChartCartesianLayerProps<Datum, ID> {
  readonly getValue?: ChartAccessor<Datum, number>
  readonly valueField?: string
  readonly projection?: 'raw' | { readonly kind: 'aggregate'; readonly reduction: ChartHeatmapReduction }
}

export interface ChartRadialLayerProps<Datum = unknown, ID extends StableID = StableID> extends ChartLayerBaseProps<Datum, ID> {
  readonly getValue?: ChartAccessor<Datum, number>
  readonly valueField?: string
  readonly getLabel?: ChartAccessor<Datum, string>
  readonly labelField?: string
}

export interface ChartDonutProps<Datum = unknown, ID extends StableID = StableID> extends ChartRadialLayerProps<Datum, ID> {
  readonly innerRadius?: number
  readonly outerRadius?: number
}

type ChartSemanticPublicProps<Props> = Props & VNodeProps & AllowedComponentProps & ComponentCustomProps

export interface ChartLineComponent {
  new <Datum = unknown, ID extends StableID = StableID>(props: ChartSemanticPublicProps<ChartLineProps<Datum, ID>>): {
    $props: ChartLineProps<Datum, ID>
  }
}

export interface ChartScatterComponent {
  new <Datum = unknown, ID extends StableID = StableID>(props: ChartSemanticPublicProps<ChartScatterProps<Datum, ID>>): {
    $props: ChartScatterProps<Datum, ID>
  }
}

export interface ChartBandComponent {
  new <Datum = unknown, ID extends StableID = StableID>(props: ChartSemanticPublicProps<ChartBandProps<Datum, ID>>): {
    $props: ChartBandProps<Datum, ID>
  }
}

export interface ChartBoxPlotComponent {
  new <Datum = unknown, ID extends StableID = StableID>(props: ChartSemanticPublicProps<ChartBoxPlotProps<Datum, ID>>): {
    $props: ChartBoxPlotProps<Datum, ID>
  }
}

export interface ChartCandlestickComponent {
  new <Datum = unknown, ID extends StableID = StableID>(props: ChartSemanticPublicProps<ChartCandlestickProps<Datum, ID>>): {
    $props: ChartCandlestickProps<Datum, ID>
  }
}

export interface ChartBarComponent {
  new <Datum = unknown, ID extends StableID = StableID>(props: ChartSemanticPublicProps<ChartBarProps<Datum, ID>>): {
    $props: ChartBarProps<Datum, ID>
  }
}

export interface ChartIntervalComponent {
  new <Datum = unknown, ID extends StableID = StableID>(props: ChartSemanticPublicProps<ChartIntervalProps<Datum, ID>>): {
    $props: ChartIntervalProps<Datum, ID>
  }
}

export interface ChartWaterfallComponent {
  new <Datum = unknown, ID extends StableID = StableID>(props: ChartSemanticPublicProps<ChartWaterfallProps<Datum, ID>>): {
    $props: ChartWaterfallProps<Datum, ID>
  }
}

export interface ChartHeatmapComponent {
  new <Datum = unknown, ID extends StableID = StableID>(props: ChartSemanticPublicProps<ChartHeatmapProps<Datum, ID>>): {
    $props: ChartHeatmapProps<Datum, ID>
  }
}

export interface ChartPieComponent {
  new <Datum = unknown, ID extends StableID = StableID>(props: ChartSemanticPublicProps<ChartRadialLayerProps<Datum, ID>>): {
    $props: ChartRadialLayerProps<Datum, ID>
  }
}

export interface ChartDonutComponent {
  new <Datum = unknown, ID extends StableID = StableID>(props: ChartSemanticPublicProps<ChartDonutProps<Datum, ID>>): {
    $props: ChartDonutProps<Datum, ID>
  }
}

const layerBaseProps = {
  id: { type: [String, Number] as PropType<StableID>, required: true },
  data: { type: Array as PropType<readonly unknown[]>, required: true },
  getID: { type: Function as PropType<ChartAccessor<unknown, StableID>>, default: undefined },
  label: { type: String, default: undefined },
}
const cartesianLayerProps = {
  ...layerBaseProps,
  xAxis: { type: [String, Number] as PropType<StableID>, required: true },
  yAxis: { type: [String, Number] as PropType<StableID>, required: true },
  getX: { type: Function as PropType<ChartAccessor<unknown, ChartAxisInputValue>>, default: undefined },
  getY: { type: Function as PropType<ChartAccessor<unknown, ChartAxisInputValue>>, default: undefined },
}

function layerComponent(kind: ChartLayerDefinition['kind'], feature: ChartFeature, extraProps: Record<string, unknown> = {}) {
  return defineComponent({
    name: `SectileChart${kind[0]?.toUpperCase()}${kind.slice(1)}`,
    props: { ...(kind === 'pie' || kind === 'donut' ? layerBaseProps : cartesianLayerProps), ...extraProps },
    setup(props) {
      const context = useInternalChart()
      const value = shallowRef(layerDefinition(props, kind))
      const record = context.declarations.register('layer', () => value.value, { chart: feature })
      watch(() => Object.values(props), () => { value.value = layerDefinition(props, kind); record.touch() }, { deep: false, flush: 'post' })
      onBeforeUnmount(record.dispose)
      return (): null => null
    },
  })
}

export const ChartLine = /* @__PURE__ */ layerComponent('line', chartLineFeature, {
  missing: { type: String as PropType<'break'>, default: undefined },
  interpolation: { type: String as PropType<ChartLineProps['interpolation']>, default: undefined },
}) as unknown as ChartLineComponent
export const ChartScatter = /* @__PURE__ */ layerComponent('scatter', chartScatterFeature, {
  projection: { type: String as PropType<'raw' | 'density'>, default: 'raw' },
  size: { type: Object as PropType<ChartScatterSize>, default: undefined },
}) as unknown as ChartScatterComponent
export const ChartBand = /* @__PURE__ */ layerComponent('band', chartBandFeature, {
  getLower: { type: Function as PropType<ChartBandProps['getLower']>, default: undefined },
  getUpper: { type: Function as PropType<ChartBandProps['getUpper']>, default: undefined },
}) as unknown as ChartBandComponent
export const ChartBoxPlot = /* @__PURE__ */ layerComponent('box', chartBoxFeature, {
  getSummary: { type: Function as PropType<ChartBoxPlotProps['getSummary']>, default: undefined },
}) as unknown as ChartBoxPlotComponent
export const ChartCandlestick = /* @__PURE__ */ layerComponent('candlestick', chartCandlestickFeature, {
  getOpen: { type: Function as PropType<ChartCandlestickProps['getOpen']>, default: undefined },
  getHigh: { type: Function as PropType<ChartCandlestickProps['getHigh']>, default: undefined },
  getLow: { type: Function as PropType<ChartCandlestickProps['getLow']>, default: undefined },
  getClose: { type: Function as PropType<ChartCandlestickProps['getClose']>, default: undefined },
  body: { type: Object as PropType<ChartCandlestickProps['body']>, default: undefined },
}) as unknown as ChartCandlestickComponent
export const ChartBar = /* @__PURE__ */ layerComponent('bar', chartBarFeature, {
  orientation: { type: String as PropType<'vertical' | 'horizontal'>, default: 'vertical' },
  placement: { type: [String, Object] as PropType<ChartBarPlacement>, default: undefined },
  body: { type: Object as PropType<ChartBarBody>, default: undefined },
}) as unknown as ChartBarComponent
export const ChartBars = ChartBar
export const ChartInterval = /* @__PURE__ */ layerComponent('interval', chartIntervalFeature, {
  getStart: { type: Function as PropType<ChartIntervalProps['getStart']>, default: undefined },
  getEnd: { type: Function as PropType<ChartIntervalProps['getEnd']>, default: undefined },
  getLane: { type: Function as PropType<ChartIntervalProps['getLane']>, default: undefined },
}) as unknown as ChartIntervalComponent
export const ChartWaterfall = /* @__PURE__ */ layerComponent('waterfall', chartWaterfallFeature, {
  openingValue: { type: Number, required: true },
  getCategory: { type: Function as PropType<ChartWaterfallProps['getCategory']>, default: undefined },
  getRole: { type: Function as PropType<ChartWaterfallProps['getRole']>, default: undefined },
  getDelta: { type: Function as PropType<ChartWaterfallProps['getDelta']>, default: undefined },
}) as unknown as ChartWaterfallComponent
export const ChartHeatmap = /* @__PURE__ */ layerComponent('heatmap', chartHeatmapFeature, {
  getValue: { type: Function as PropType<ChartAccessor<unknown, number>>, default: undefined },
  valueField: { type: String, default: undefined },
  projection: { type: [String, Object] as PropType<ChartHeatmapProps['projection']>, default: 'raw' },
}) as unknown as ChartHeatmapComponent
export const ChartPie = /* @__PURE__ */ layerComponent('pie', chartPieFeature, {
  getValue: { type: Function as PropType<ChartAccessor<unknown, number>>, default: undefined },
  valueField: { type: String, default: undefined },
  getLabel: { type: Function as PropType<ChartAccessor<unknown, string>>, default: undefined },
  labelField: { type: String, default: undefined },
}) as unknown as ChartPieComponent
export const ChartDonut = /* @__PURE__ */ layerComponent('donut', chartPieFeature, {
  getValue: { type: Function as PropType<ChartAccessor<unknown, number>>, default: undefined },
  valueField: { type: String, default: undefined },
  getLabel: { type: Function as PropType<ChartAccessor<unknown, string>>, default: undefined },
  labelField: { type: String, default: undefined },
  innerRadius: { type: Number, default: 0.5 },
  outerRadius: { type: Number, default: 1 },
}) as unknown as ChartDonutComponent

function layerDefinition(props: Record<string, unknown>, kind: ChartLayerDefinition['kind']): object {
  return defined({
    kind, id: props['id'], data: props['data'], getID: props['getID'], label: props['label'],
    xAxis: props['xAxis'], yAxis: props['yAxis'], getX: props['getX'], getY: props['getY'], missing: props['missing'],
    interpolation: props['interpolation'],
    getLower: props['getLower'], getUpper: props['getUpper'],
    getSummary: props['getSummary'],
    getOpen: props['getOpen'], getHigh: props['getHigh'], getLow: props['getLow'], getClose: props['getClose'], body: props['body'],
    projection: props['projection'], orientation: props['orientation'], placement: props['placement'], getValue: props['getValue'], size: props['size'],
    getStart: props['getStart'], getEnd: props['getEnd'], getLane: props['getLane'],
    openingValue: props['openingValue'], getCategory: props['getCategory'], getRole: props['getRole'], getDelta: props['getDelta'],
    valueField: props['valueField'], getLabel: props['getLabel'], labelField: props['labelField'],
    innerRadius: props['innerRadius'], outerRadius: props['outerRadius'],
  })
}

export interface ChartAxisViewProps<ID extends StableID = StableID> {
  readonly axis?: ID
  readonly initial?: ChartAxisViewWindow
  readonly trailing?: ChartTrailingViewWindow
  readonly minimumSpan?: number
  readonly maximumSpan?: number
  readonly update?: ChartAxisViewUpdateMode
}

export const ChartAxisView = /* @__PURE__ */ defineComponent({
  name: 'SectileChartAxisView',
  props: {
    axis: { type: [String, Number] as PropType<StableID>, default: undefined },
    initial: { type: Object as PropType<ChartAxisViewWindow>, default: undefined },
    trailing: { type: Object as PropType<ChartTrailingViewWindow>, default: undefined },
    minimumSpan: { type: Number, default: undefined },
    maximumSpan: { type: Number, default: undefined },
    update: { type: String as PropType<ChartAxisViewUpdateMode>, default: 'preserve' },
  },
  setup(props) {
    const context = useInternalChart()
    const inheritedAxis = inject(chartAxisKey, undefined)
    const read = (): ChartAxisViewCapability => viewCapability(props, inheritedAxis?.value)
    const value = shallowRef(read())
    const record = context.declarations.register('view', () => value.value, { chart: chartViewFeature })
    watch(() => [props.axis, inheritedAxis?.value, props.initial, props.trailing, props.minimumSpan, props.maximumSpan, props.update] as const, () => {
      value.value = read(); record.touch()
    }, { deep: false, flush: 'post' })
    onBeforeUnmount(record.dispose)
    return (): null => null
  },
})

function viewCapability(props: Record<string, unknown>, inheritedAxis?: StableID): ChartAxisViewCapability {
  const axisID = props['axis'] ?? inheritedAxis
  if (axisID === undefined) throw new TypeError('ChartAxisView requires an axis prop or an enclosing ChartXAxis or ChartYAxis.')
  return Object.freeze(defined({
    axisID, initial: props['initial'], trailing: props['trailing'], minimumSpan: props['minimumSpan'],
    maximumSpan: props['maximumSpan'], update: props['update'],
  })) as ChartAxisViewCapability
}

export interface ChartNavigationProps<ID extends StableID = StableID> {
  readonly axes?: readonly ID[]
  readonly drag?: DOMChartDragMode
  readonly wheel?: DOMChartWheelMode
  readonly wheelModifier?: DOMChartWheelModifier
  readonly pinch?: boolean
  readonly keyboard?: boolean
}

export const ChartNavigation = /* @__PURE__ */ defineComponent({
  name: 'SectileChartNavigation',
  props: {
    axes: { type: Array as PropType<readonly StableID[]>, default: undefined },
    drag: { type: String as PropType<DOMChartDragMode>, default: 'none' },
    wheel: { type: String as PropType<DOMChartWheelMode>, default: 'native' },
    wheelModifier: { type: String as PropType<DOMChartWheelModifier>, default: 'none' },
    pinch: { type: Boolean, default: false },
    keyboard: { type: Boolean, default: false },
  },
  setup(props) {
    const context = useInternalChart()
    const value = shallowRef(navigationDefinition(props))
    const record = context.declarations.register('navigation', () => value.value, { chart: chartViewFeature, dom: domChartNavigationFeature })
    watch(() => [props.axes, props.drag, props.wheel, props.wheelModifier, props.pinch, props.keyboard] as const, () => {
      const next = navigationDefinition(props)
      if (sameNavigation(value.value, next)) return
      value.value = next; record.touch()
    }, { deep: false, flush: 'post' })
    onBeforeUnmount(record.dispose)
    return (): null => null
  },
})

function navigationDefinition(props: Record<string, unknown>): DOMChartNavigation {
  return Object.freeze(defined({
    axes: props['axes'], drag: props['drag'], wheel: props['wheel'], wheelModifier: props['wheelModifier'],
    pinch: props['pinch'], keyboard: props['keyboard'],
  })) as DOMChartNavigation
}

function sameNavigation(left: DOMChartNavigation, right: DOMChartNavigation): boolean {
  return sameStableIDs(left.axes, right.axes)
    && left.drag === right.drag
    && left.wheel === right.wheel
    && left.wheelModifier === right.wheelModifier
    && left.pinch === right.pinch
    && left.keyboard === right.keyboard
    && left.controlAlternative === right.controlAlternative
}

function sameStableIDs(left: readonly StableID[] | undefined, right: readonly StableID[] | undefined): boolean {
  if (left === right) return true
  if (left === undefined || right === undefined || left.length !== right.length) return false
  for (let index = 0; index < left.length; index += 1) if (left[index] !== right[index]) return false
  return true
}

export const ChartViewControls = /* @__PURE__ */ defineComponent({
  name: 'SectileChartViewControls', inheritAttrs: false,
  props: { axis: { type: [String, Number] as PropType<StableID>, default: undefined } },
  setup(props, { attrs, slots }) {
    const context = useInternalChart()
    const inheritedAxis = inject(chartAxisKey, undefined)
    const initialAxis = props.axis ?? inheritedAxis?.value
    if (initialAxis === undefined) throw new TypeError('ChartViewControls requires an axis prop or an enclosing ChartXAxis or ChartYAxis.')
    const axis = shallowRef(initialAxis)
    provide(chartControlAxisKey, axis)
    watch(() => [props.axis, inheritedAxis?.value] as const, () => {
      axis.value = (props.axis ?? inheritedAxis?.value) as StableID
    }, { deep: false, flush: 'sync' })
    const record = context.declarations.register('controls', () => 'built-in', { chart: chartViewFeature })
    onBeforeUnmount(record.dispose)
    return (): VNodeChild => h('div', { ...attrs, 'data-scope': 'chart', 'data-part': 'view-controls' }, slots['default']?.())
  },
})

export const ChartExternalViewControls = /* @__PURE__ */ defineComponent({
  name: 'SectileChartExternalViewControls',
  setup() {
    const context = useInternalChart()
    const record = context.declarations.register('controls', () => 'external', { chart: chartViewFeature })
    onBeforeUnmount(record.dispose)
    return (): null => null
  },
})

// The controls name these one by one. A bundler keeps a component that nothing uses where its props spread another object.
const controlAxisProp = { type: [String, Number] as PropType<StableID>, default: undefined }
const controlLabelProp = { type: String, default: undefined }

/**
 * Render one view control: disabled while its action would leave the view unchanged, such as a pan at
 * the data's edge or a zoom at its span limit. A press that reaches such a bound hands focus to another
 * control of the same group, the opposite direction first, so keyboard users keep their place.
 */
function useViewControl(part: string, read: (axis: StableID) => ChartViewAction<StableID>, axisProp: () => StableID | undefined) {
  const context = useInternalChart()
  const inheritedAxis = inject(chartControlAxisKey, inject(chartAxisKey, undefined))
  const axis = (): StableID => requiredControlAxis(axisProp(), inheritedAxis?.value)
  const idle = computed(() => context.controller.value === null || !changesView(context.view.value, read(axis())))
  const press = (event: MouseEvent): void => {
    const control = event.currentTarget as HTMLButtonElement | null
    context.dispatchViewControl(read(axis()) as Extract<ChartEvent<StableID>, { axisID: StableID }>)
    if (!control || focusedElementOf(control) !== control) return
    void nextTick(() => {
      if (!control.disabled) return
      const group = control.closest('[data-scope="chart"][data-part="view-controls"]') ?? control.parentElement
      const available = [...group?.querySelectorAll<HTMLButtonElement>('button[data-scope="chart"]:not(:disabled)') ?? []]
      ;(available.find(button => button.dataset['part'] === part) ?? available[0])?.focus({ preventScroll: true })
    })
  }
  return { context, axis, idle, press, part }
}

/** Whether the action would change the current view; a control whose action would not is disabled. */
function changesView(view: ChartViewState | null, action: ChartViewAction<StableID>): boolean {
  if (view === null) return false
  const result = reduceChartViewAction(view, action)
  return result.ok && result.value.changed
}

function renderViewControl(
  control: ReturnType<typeof useViewControl>,
  attrs: Record<string, unknown>,
  details: { readonly label: string; readonly content: VNode[] | string },
): VNodeChild {
  return h('button', {
    ...attrs, type: 'button', ...(control.idle.value ? { disabled: true } : {}),
    'aria-label': details.label,
    'data-scope': 'chart', 'data-part': control.part,
    'aria-disabled': control.context.isAxisPointerOwned(control.axis()) ? 'true' : attrs['aria-disabled'],
    onClick: control.press,
  }, details.content)
}

export const ChartPanControl = /* @__PURE__ */ defineComponent({
  name: 'SectileChartPanControl', inheritAttrs: false,
  props: {
    axis: controlAxisProp, label: controlLabelProp,
    direction: { type: String as PropType<'backward' | 'forward'>, required: true }, step: { type: Number, default: 0.1 },
  },
  setup(props, { attrs, slots }) {
    const control = useViewControl('pan-control', axisID => ({
      type: 'pan-axis-view', axisID, fraction: props.direction === 'backward' ? -props.step : props.step, phase: 'settled',
    }), () => props.axis)
    return (): VNodeChild => renderViewControl(control, attrs, {
      label: props.label ?? `Pan ${String(control.axis())} ${props.direction}`, content: slots['default']?.() ?? props.direction,
    })
  },
})

export const ChartZoomControl = /* @__PURE__ */ defineComponent({
  name: 'SectileChartZoomControl', inheritAttrs: false,
  props: {
    axis: controlAxisProp, label: controlLabelProp,
    direction: { type: String as PropType<'in' | 'out'>, required: true }, factor: { type: Number, default: 1.25 },
  },
  setup(props, { attrs, slots }) {
    const control = useViewControl('zoom-control', axisID => ({
      type: 'zoom-axis-view', axisID, factor: props.direction === 'in' ? props.factor : 1 / props.factor, anchor: 0.5, phase: 'settled',
    }), () => props.axis)
    return (): VNodeChild => renderViewControl(control, attrs, {
      label: props.label ?? `Zoom ${String(control.axis())} ${props.direction}`, content: slots['default']?.() ?? props.direction,
    })
  },
})

export const ChartResetView = /* @__PURE__ */ defineComponent({
  name: 'SectileChartResetView', inheritAttrs: false,
  props: { axis: controlAxisProp, label: controlLabelProp, to: { type: String as PropType<'initial' | 'latest'>, default: 'initial' } },
  setup(props, { attrs, slots }) {
    const control = useViewControl('reset-view', axisID => ({ type: 'reset-axis-view', axisID, to: props.to, phase: 'settled' }), () => props.axis)
    return (): VNodeChild => renderViewControl(control, attrs, {
      label: props.label ?? `Reset ${String(control.axis())} view`, content: slots['default']?.() ?? 'Reset',
    })
  },
})

export const ChartPlot = /* @__PURE__ */ defineComponent({
  name: 'SectileChartPlot', inheritAttrs: false,
  setup(_props, { attrs, slots }) {
    return (): VNodeChild => h('div', { ...attrs, 'data-scope': 'chart', 'data-part': 'plot' }, slots['default']?.())
  },
})

function canvasComponent(name: string, features: readonly DOMChartFeature[]) {
  return defineComponent({
    name, inheritAttrs: false,
    setup(_props, { attrs }) {
      const context = useInternalChart()
      return (): VNodeChild => h('canvas', {
        ...attrs,
        ref: (element: unknown) => { context.setCanvas(element as HTMLCanvasElement | null, features) },
        'aria-hidden': 'true', 'data-scope': 'chart', 'data-part': 'renderer',
      })
    },
  })
}

/** The canvas of the chart, with the default renderer and the axes, the grid and the legend that DOM draws. */
export const ChartRenderer = /* @__PURE__ */ canvasComponent('SectileChartRenderer', [domChartRendererFeature, domChartGuidesFeature])

export const ChartCanvas = ChartRenderer

/** The canvas of a chart whose `dom.renderer` is a renderer object that draws everything, so the default one is not loaded. */
export const ChartSurface = /* @__PURE__ */ canvasComponent('SectileChartSurface', [])

function semanticMarker(name: string, part: string) {
  return defineComponent({
    name,
    setup() { useInternalChart(); return (): null => null },
  })
}

export const ChartGrid = /* @__PURE__ */ semanticMarker('SectileChartGrid', 'grid')
export const ChartGridLines = ChartGrid
export const ChartLegend = /* @__PURE__ */ semanticMarker('SectileChartLegend', 'legend')
export const ChartAxisTicks = /* @__PURE__ */ semanticMarker('SectileChartAxisTicks', 'axis-ticks')
export const ChartTicks = ChartAxisTicks

export type ChartBoundProviderPublicProps = VNodeProps & AllowedComponentProps & ComponentCustomProps
export interface ChartBoundProviderComponent<ID extends StableID = StableID> {
  new (props: ChartBoundProviderPublicProps): {
    $props: ChartBoundProviderPublicProps
    $slots: { default?: (props: ChartProviderSlotProps<ID>) => VNodeChild }
  }
}
export interface ChartBoundRootComponent<ID extends StableID = StableID> {
  new (props: ChartRootPublicProps<ID>): {
    $props: ChartRootPublicProps<ID>
    $slots: { default?: (props: ChartRootSlotProps<ID>) => VNodeChild }
    readonly controller: ShallowRef<ChartController<ID> | null>
    getDeclarationDiagnostics(): ChartDeclarationDiagnostics
    refresh(): void
  }
}

export interface ChartComponents<ID extends StableID = StableID> {
  readonly Provider: ChartBoundProviderComponent<ID>
  readonly Root: ChartBoundRootComponent<ID>
  readonly Cartesian: typeof ChartCartesian
  readonly Radial: typeof ChartRadial
  readonly XAxis: typeof ChartXAxis
  readonly YAxis: typeof ChartYAxis
  readonly AxisView: typeof ChartAxisView
  readonly Line: typeof ChartLine
  readonly Scatter: typeof ChartScatter
  readonly Band: typeof ChartBand
  readonly BoxPlot: typeof ChartBoxPlot
  readonly Bar: typeof ChartBar
  readonly Bars: typeof ChartBars
  readonly Interval: typeof ChartInterval
  readonly Waterfall: typeof ChartWaterfall
  readonly Heatmap: typeof ChartHeatmap
  readonly Pie: typeof ChartPie
  readonly Donut: typeof ChartDonut
  readonly Navigation: typeof ChartNavigation
  readonly ViewControls: typeof ChartViewControls
  readonly ExternalViewControls: typeof ChartExternalViewControls
  readonly PanControl: typeof ChartPanControl
  readonly ZoomControl: typeof ChartZoomControl
  readonly ResetView: typeof ChartResetView
  readonly Plot: typeof ChartPlot
  readonly Renderer: typeof ChartRenderer
  readonly Canvas: typeof ChartCanvas
  readonly Surface: typeof ChartSurface
  readonly Grid: typeof ChartGrid
  readonly GridLines: typeof ChartGridLines
  readonly Legend: typeof ChartLegend
  readonly AxisTicks: typeof ChartAxisTicks
  readonly Ticks: typeof ChartTicks
}

const chartSuiteKey: InjectionKey<object> = Symbol('SectileChartSuite')
const chartComponentSuites = new WeakMap<object, unknown>()

export function createChartComponents<ID extends StableID>(controller: ChartController<ID>): ChartComponents<ID> {
  if (controller === null || typeof controller !== 'object') throw new TypeError('createChartComponents requires a Chart controller.')
  const cached = chartComponentSuites.get(controller)
  if (cached !== undefined) return cached as ChartComponents<ID>
  const token = Object.freeze({ controller })
  const suite = Object.freeze({
    Provider: boundChartProvider(controller, token),
    Root: boundChartRoot<ID>(token),
    Cartesian: ChartCartesian,
    Radial: ChartRadial,
    XAxis: ChartXAxis,
    YAxis: ChartYAxis,
    AxisView: ChartAxisView,
    Line: ChartLine,
    Scatter: ChartScatter,
    Band: ChartBand,
    BoxPlot: ChartBoxPlot,
    Bar: ChartBar,
    Bars: ChartBars,
    Interval: ChartInterval,
    Waterfall: ChartWaterfall,
    Heatmap: ChartHeatmap,
    Pie: ChartPie,
    Donut: ChartDonut,
    Navigation: ChartNavigation,
    ViewControls: ChartViewControls,
    ExternalViewControls: ChartExternalViewControls,
    PanControl: ChartPanControl,
    ZoomControl: ChartZoomControl,
    ResetView: ChartResetView,
    Plot: ChartPlot,
    Renderer: ChartRenderer,
    Canvas: ChartCanvas,
    Surface: ChartSurface,
    Grid: ChartGrid,
    GridLines: ChartGridLines,
    Legend: ChartLegend,
    AxisTicks: ChartAxisTicks,
    Ticks: ChartTicks,
  }) as unknown as ChartComponents<ID>
  chartComponentSuites.set(controller, suite)
  return suite
}

function boundChartProvider<ID extends StableID>(controller: ChartController<ID>, token: object): ChartBoundProviderComponent<ID> {
  return defineComponent({
    name: 'SectileBoundChartProvider',
    inheritAttrs: false,
    setup(_props, { attrs, slots }) {
      provide(chartSuiteKey, token)
      return (): VNodeChild => h(ChartProviderRuntime, { ...attrs, controller }, slots)
    },
  }) as unknown as ChartBoundProviderComponent<ID>
}

function boundChartRoot<ID extends StableID>(token: object): ChartBoundRootComponent<ID> {
  return defineComponent({
    name: 'SectileBoundChartRoot',
    inheritAttrs: false,
    setup(_props, { attrs, slots }) {
      if (inject(chartSuiteKey, undefined) !== token) {
        throw new TypeError('Controller-bound Chart.Root requires its matching Chart.Provider.')
      }
      return (): VNodeChild => h(ChartRootRuntime, attrs, slots)
    },
  }) as unknown as ChartBoundRootComponent<ID>
}

function requiredControlAxis(axis: StableID | undefined, inheritedAxis: StableID | undefined): StableID {
  const resolved = axis ?? inheritedAxis
  if (resolved === undefined) throw new TypeError('Chart view control requires an axis prop or an enclosing axis control scope.')
  return resolved
}

function publishVueChartCommand<ID extends StableID>(
  command: ChartCommand<ID>,
  publishSnapshot: () => void,
  publishCommand: (command: ChartCommand<ID>) => void,
  publishProposal: (command: ChartCommand<ID>) => void,
  publishChange?: (command: ChartCommand<ID>) => void,
): void {
  let failure: readonly [unknown] | undefined
  try { publishSnapshot() }
  catch (error) { failure ??= [error] }
  try { publishCommand(command) }
  catch (error) { failure ??= [error] }
  try { publishProposal(command) }
  catch (error) { failure ??= [error] }
  if (publishChange !== undefined) {
    try { publishChange(command) }
    catch (error) { failure ??= [error] }
  }
  if (failure !== undefined) throw failure[0]
}

function bindController<ID extends StableID>(
  controller: ChartController<ID>,
  options: UseChartStateOptions<ID>,
  owned: boolean,
): UseChartResult<ID> {
  const snapshot = shallowRef(controller.getSnapshot())
  const projection = shallowRef<ChartProjection<ID> | null>(null)
  const connection = shallowRef<DOMChartConnection<ID> | null>(null)
  let active = true
  const controlledFlags = {
    activeDatum: options.activeDatum !== undefined,
    cursor: options.cursor !== undefined,
    selection: options.selection !== undefined,
    view: options.view !== undefined,
  }
  const publish = (): void => {
    if (!active) return
    const previous = snapshot.value
    const current = controller.getSnapshot()
    if (current === previous) return
    snapshot.value = current
    let failure: readonly [unknown] | undefined
    if (!controlledFlags.activeDatum && current.state.activeDatum !== previous.state.activeDatum) {
      try { options.onActiveDatumChange?.(current.state.activeDatum) }
      catch (error) { failure ??= [error] }
    }
    if (!controlledFlags.cursor && current.state.cursor !== previous.state.cursor) {
      try { options.onCursorChange?.(current.state.cursor) }
      catch (error) { failure ??= [error] }
    }
    if (!controlledFlags.selection && current.state.selection !== previous.state.selection) {
      try { options.onSelectionChange?.(current.state.selection) }
      catch (error) { failure ??= [error] }
    }
    if (!controlledFlags.view && current.state.view !== previous.state.view) {
      try { options.onViewChange?.(current.state.view) }
      catch (error) { failure ??= [error] }
    }
    if (failure !== undefined) throw failure[0]
  }
  const publishComposableCommand = (command: ChartCommand<ID>): void => { options.onCommand?.(command) }
  const publishComposableProposal = (command: ChartCommand<ID>): void => {
    if (command.type === 'active-change-requested' && options.activeDatum !== undefined) options.activeDatum.value = command.id
    else if (command.type === 'cursor-change-requested' && options.cursor !== undefined) options.cursor.value = command.id
    else if (command.type === 'selection-change-requested' && options.selection !== undefined) options.selection.value = command.selection
    else if (command.type === 'view-change-requested' && options.view !== undefined) options.view.value = command.view
  }
  const publishComposableChange = (command: ChartCommand<ID>): void => {
    if (command.type === 'active-change-requested') options.onActiveDatumChange?.(command.id)
    else if (command.type === 'cursor-change-requested') options.onCursorChange?.(command.id)
    else if (command.type === 'selection-change-requested') options.onSelectionChange?.(command.selection)
    else if (command.type === 'view-change-requested') options.onViewChange?.(command.view)
  }
  const unsubscribeCommands = controller.subscribeCommands((command) => {
    publishVueChartCommand(command, publish, publishComposableCommand, publishComposableProposal, publishComposableChange)
  })
  const unsubscribeSnapshots = controller.subscribeSnapshots(() => { publish() })
  const result: UseChartResult<ID> = {
    controller, snapshot, projection, connection,
    replaceModel(model, replacement) { const value = controller.replaceModel(model, replacement); publish(); return value },
    replaceDefinition(definition, replacement) { const value = controller.replaceDefinition(definition, replacement); publish(); return value },
    applyPatch(patch, replacement) { const value = controller.applyPatch(patch, replacement); publish(); return value },
    dispatch(event, expectedRevision) { const value = controller.dispatch(event, expectedRevision); publish(); return value },
    syncControlledValues() { const value = controller.syncControlledValues(controlledValues(options)); publish(); return value },
    dispose() {
      if (!active) return
      active = false
      connection.value?.disconnect(); connection.value = null
      unsubscribeCommands()
      unsubscribeSnapshots()
      if (owned) controller.dispose()
    },
  }
  return Object.freeze(result)
}

function controlledValues<ID extends StableID>(options: UseChartStateOptions<ID>): ChartControlledValues<ID> {
  return Object.freeze({
    ...(options.activeDatum === undefined ? {} : { activeDatum: options.activeDatum.value }),
    ...(options.cursor === undefined ? {} : { cursor: options.cursor.value }),
    ...(options.selection === undefined ? {} : { selection: options.selection.value }),
    ...(options.view === undefined ? {} : { view: options.view.value }),
  })
}

/** The values an owner holds, as the option a replacement takes; nothing while the owner holds none. */
function controlledReplacement<ID extends StableID>(values: ChartControlledValues<ID>): { readonly controlled?: ChartControlledValues<ID> } {
  return Object.keys(values).length === 0 ? {} : { controlled: values }
}

function refusal(error: ChartError): TypeError {
  return new TypeError(`${error.code}: ${error.message}`, { cause: error })
}

function defaultValues<ID extends StableID>(options: UseChartStateOptions<ID>): { readonly initialValues?: ChartControlledValues<ID> } {
  const values: ChartControlledValues<ID> = Object.freeze({
    ...(options.activeDatum !== undefined || options.defaultActiveDatum === undefined ? {} : { activeDatum: options.defaultActiveDatum }),
    ...(options.cursor !== undefined || options.defaultCursor === undefined ? {} : { cursor: options.defaultCursor }),
    ...(options.selection !== undefined || options.defaultSelection === undefined ? {} : { selection: options.defaultSelection }),
    ...(options.view !== undefined || options.defaultView === undefined ? {} : { view: options.defaultView }),
  })
  return Object.keys(values).length === 0 ? {} : { initialValues: values }
}

function assertControlledDefaults<ID extends StableID>(options: UseChartStateOptions<ID>): void {
  if ((options.activeDatum !== undefined && options.defaultActiveDatum !== undefined)
    || (options.cursor !== undefined && options.defaultCursor !== undefined)
    || (options.selection !== undefined && options.defaultSelection !== undefined)
    || (options.view !== undefined && options.defaultView !== undefined)) {
    throw new TypeError('Chart controlled values and their default counterparts are mutually exclusive.')
  }
}

function assertRootControlledDefaults(props: Record<string, unknown>): void {
  if ((props['modelValue'] !== undefined && props['defaultValue'] !== undefined)
    || (props['activeDatum'] !== undefined && props['defaultActiveDatum'] !== undefined)
    || (props['cursor'] !== undefined && props['defaultCursor'] !== undefined)
    || (props['view'] !== undefined && props['defaultView'] !== undefined)) {
    throw new TypeError('ChartRoot controlled props and their default counterparts are mutually exclusive.')
  }
}

function defined<T extends object>(value: T): T {
  return Object.fromEntries(Object.entries(value).filter(([, entry]) => entry !== undefined)) as T
}
