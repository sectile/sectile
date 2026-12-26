import {
  computed,
  defineComponent,
  h,
  inject,
  mergeProps,
  nextTick,
  onBeforeUnmount,
  onScopeDispose,
  provide,
  shallowReactive,
  shallowRef,
  toValue,
  watch,
  type MaybeRefOrGetter,
  type InjectionKey,
  type PropType,
  type Ref,
  type ShallowRef,
  type SlotsType,
  type VNodeChild,
} from 'vue'
import type { Result, StableID } from '@sectile/core'
import type { VirtualErrorCode } from '@sectile/virtual'
import {
  createAxisMeasurementResolver,
  createVirtualizer,
  virtualItemStyle,
  virtualSurfaceStyle,
  type VirtualInsets,
  type VirtualItemStyleOptions,
  type VirtualLayoutMutation,
  type VirtualLayoutPlan,
  type VirtualLayoutStrategy,
  type VirtualMeasurementResolver,
  type VirtualMeasurementBatchResolver,
  type VirtualPlacement,
  type VirtualPoint,
  type VirtualRect,
  type VirtualScrollAlignment,
  type VirtualScrollport,
  type VirtualScrollWriter,
  type VirtualViewportReader,
  type VirtualizerConnection,
  type VirtualizerEnvironment,
  type VirtualizerErrorHandler,
  type VirtualizerMutationOptions,
} from '@sectile/dom/virtual'
import { Primitive, type PrimitiveAs } from '../primitive.js'

export type VirtualizerHostErrorCode = 'virtualizer-not-connected'
export type VirtualizerOperationResult<T> = Result<
  T,
  VirtualErrorCode | VirtualizerHostErrorCode
>

export interface UseVirtualizerOptions<
  State,
  ID extends StableID,
  Measurement,
  Mutation,
> {
  readonly state: Ref<State>
  readonly strategy: VirtualLayoutStrategy<State, ID, Measurement, Mutation>
  readonly scrollport?: ShallowRef<VirtualScrollport | null | undefined>
  readonly surface?: ShallowRef<HTMLElement | null | undefined>
  readonly overscan?: MaybeRefOrGetter<
    number | Partial<VirtualInsets> | undefined
  >
  readonly viewportInsets?: MaybeRefOrGetter<
    number | Partial<VirtualInsets> | undefined
  >
  readonly initialViewport?: VirtualRect
  readonly measure?: VirtualMeasurementResolver<State, ID, Measurement>
  readonly measureBatch?: VirtualMeasurementBatchResolver<State, ID, Measurement>
  readonly measureItems?: MaybeRefOrGetter<boolean | undefined>
  readonly readViewport?: VirtualViewportReader
  readonly writeScroll?: VirtualScrollWriter
  readonly environment?: VirtualizerEnvironment
  readonly onPlanChange?: (plan: VirtualLayoutPlan<ID>) => void
  readonly onStateChange?: (state: State) => void
  readonly onError?: VirtualizerErrorHandler
}

export interface UseVirtualizerReturn<
  State,
  ID extends StableID,
  Measurement,
  Mutation,
> {
  readonly scrollport: ShallowRef<VirtualScrollport | null | undefined>
  readonly surface: ShallowRef<HTMLElement | null | undefined>
  readonly plan: ShallowRef<VirtualLayoutPlan<ID> | null>
  readonly connection: ShallowRef<
    VirtualizerConnection<State, ID, Measurement, Mutation> | undefined
  >
  registerFrame(element: HTMLElement): () => void
  registerItem(element: HTMLElement, id: ID): () => void
  measure(
    measurements: readonly Measurement[],
  ): VirtualizerOperationResult<VirtualLayoutMutation<State>>
  mutate(
    mutation: Mutation,
    options?: VirtualizerMutationOptions,
  ): VirtualizerOperationResult<VirtualLayoutMutation<State>>
  scrollTo(
    id: ID,
    alignment?: VirtualScrollAlignment,
  ): VirtualizerOperationResult<VirtualPoint>
  refresh(): void
  refreshItemMeasurements(): void
  flush(): VirtualizerOperationResult<VirtualLayoutPlan<ID>>
}

export type VirtualizerItemSize = 'none' | 'width' | 'height' | 'both'
export type VirtualizerScrollportTarget =
  | 'root'
  | 'document'
  | HTMLElement
  | Document

export interface VirtualizerRootProps {
  readonly defaultState: object
  readonly strategy: VirtualLayoutStrategy<object, StableID, unknown, unknown>
  readonly scrollport?: VirtualizerScrollportTarget | null
  readonly overscan?: number | Partial<VirtualInsets>
  readonly viewportInsets?: number | Partial<VirtualInsets>
  readonly initialViewport?: VirtualRect
  readonly measure?: VirtualMeasurementResolver<object, StableID, unknown>
  readonly measureBatch?: VirtualMeasurementBatchResolver<object, StableID, unknown>
  readonly measureItems?: boolean
  readonly as?: PrimitiveAs
  readonly asChild?: boolean
}

export interface VirtualizerRootSlotProps {
  readonly state: object
  readonly plan: VirtualLayoutPlan<StableID> | null
  readonly placements: readonly VirtualPlacement<StableID>[]
  scrollTo(
    id: StableID,
    alignment?: VirtualScrollAlignment,
  ): VirtualizerOperationResult<VirtualPoint>
  measure(
    measurements: readonly unknown[],
  ): VirtualizerOperationResult<VirtualLayoutMutation<object>>
  mutate(
    mutation: unknown,
    options?: VirtualizerMutationOptions,
  ): VirtualizerOperationResult<VirtualLayoutMutation<object>>
  refresh(): void
  refreshItemMeasurements(): void
  flush(): VirtualizerOperationResult<VirtualLayoutPlan<StableID>>
}

export interface VirtualizerFrameProps {
  readonly as?: PrimitiveAs
  readonly asChild?: boolean
}

export interface VirtualizerSurfaceProps {
  readonly as?: PrimitiveAs
  readonly asChild?: boolean
}

export interface VirtualizerItemProps {
  readonly placement: VirtualPlacement<StableID>
  readonly size?: VirtualizerItemSize
  readonly as?: PrimitiveAs
  readonly asChild?: boolean
}

export interface VirtualizerRootExpose extends VirtualizerRootSlotProps {
  readonly scrollport: ShallowRef<VirtualScrollport | null | undefined>
  readonly surface: ShallowRef<HTMLElement | null | undefined>
}

interface DesiredItem<ID extends StableID> {
  readonly id: ID
  readonly token: object
}

interface VirtualizerContext {
  readonly plan: Readonly<ShallowRef<VirtualLayoutPlan<StableID> | null>>
  readonly surface: ShallowRef<HTMLElement | null | undefined>
  /** False while the plan still comes from the initial viewport, as in a server render. */
  readonly connected: Readonly<Ref<boolean>>
  registerFrame(element: HTMLElement): () => void
  registerItem(element: HTMLElement, id: StableID): () => void
}

/**
 * A vertical list provides this so that, until the viewport is observed, its surface and
 * items fill the width the host gives them instead of the guessed initial width.
 */
export const virtualizerFluidWidthKey: InjectionKey<boolean> = Symbol('SectileVirtualizerFluidWidth')

export interface VirtualizerSurfaceRegistration {
  /** Whether the width is still unobserved and the content should fill its container. */
  fluidWidth(): boolean
  registerItem(element: HTMLElement, id: StableID): () => void
}

type VirtualizerSurfaceContext = VirtualizerSurfaceRegistration

const virtualizerContextKey = Symbol('SectileVirtualizerRoot')
const virtualizerSurfaceContextKey = Symbol('SectileVirtualizerSurface')

export function useVirtualizer<State, ID extends StableID, Measurement, Mutation>(
  options: UseVirtualizerOptions<State, ID, Measurement, Mutation>,
): UseVirtualizerReturn<State, ID, Measurement, Mutation> {
  const scrollport = options.scrollport
    ?? shallowRef<VirtualScrollport | null | undefined>(null)
  const surface = options.surface
    ?? shallowRef<HTMLElement | null | undefined>(null)
  const plan = shallowRef<VirtualLayoutPlan<ID> | null>(null)
  const connection =
    shallowRef<VirtualizerConnection<State, ID, Measurement, Mutation>>()
  const frames = new Map<HTMLElement, object>()
  const frameRegistrations = new Map<HTMLElement, () => void>()
  const items = new Map<HTMLElement, DesiredItem<ID>>()
  const itemRegistrations = new Map<HTMLElement, () => void>()
  let connectedScrollport: VirtualScrollport | undefined
  let connectedSurface: HTMLElement | undefined
  let disposed = false

  const report = (error: Parameters<VirtualizerErrorHandler>[0]): void => {
    options.onError?.(error)
  }
  const updateInitialPlan = (): void => {
    if (options.initialViewport === undefined) {
      plan.value = null
      return
    }
    const overscan = toValue(options.overscan)
    const result = options.strategy.tryQuery(options.state.value, {
      viewport: options.initialViewport,
      ...(overscan === undefined ? {} : { overscan }),
    })
    if (!result.ok) {
      report(result.error)
      return
    }
    plan.value = result.value
    options.onPlanChange?.(result.value)
  }
  updateInitialPlan()

  const disconnectConnection = (): void => {
    frameRegistrations.clear()
    itemRegistrations.clear()
    const current = connection.value
    connection.value = undefined
    connectedScrollport = undefined
    connectedSurface = undefined
    current?.disconnect()
  }
  const connect = (): void => {
    if (disposed) return
    disconnectConnection()
    const currentScrollport = scrollport.value
    const currentSurface = surface.value
    if (
      currentScrollport === null
      || currentScrollport === undefined
      || currentSurface === null
      || currentSurface === undefined
    ) {
      updateInitialPlan()
      return
    }
    const overscan = toValue(options.overscan)
    const viewportInsets = toValue(options.viewportInsets)
    const measureItems = toValue(options.measureItems)
    const next = createVirtualizer({
      scrollport: currentScrollport,
      surface: currentSurface,
      state: options.state.value,
      strategy: options.strategy,
      ...(overscan === undefined ? {} : { overscan }),
      ...(viewportInsets === undefined ? {} : { viewportInsets }),
      ...(options.measure === undefined ? {} : { measure: options.measure }),
      ...(options.measureBatch === undefined ? {} : { measureBatch: options.measureBatch }),
      ...(measureItems === undefined ? {} : { measureItems }),
      ...(options.readViewport === undefined
        ? {}
        : { readViewport: options.readViewport }),
      ...(options.writeScroll === undefined
        ? {}
        : { writeScroll: options.writeScroll }),
      ...(options.environment === undefined
        ? {}
        : { environment: options.environment }),
      onPlanChange: (value, host) => {
        const previous = plan.value?.contentSize
        plan.value = value
        options.onPlanChange?.(value)
        if (previous?.width !== value.contentSize.width || previous.height !== value.contentSize.height) {
          void nextTick(() => {
            if (connection.value === host && plan.value === value) host.settleSurface()
          })
        }
      },
      onStateChange: (value) => {
        options.state.value = value
        options.onStateChange?.(value)
      },
      onError: report,
    })
    connectedScrollport = currentScrollport
    connectedSurface = currentSurface
    connection.value = next
    for (const frame of frames.keys()) {
      frameRegistrations.set(frame, next.registerFrame(frame))
    }
    for (const [item, desired] of items) {
      itemRegistrations.set(item, next.registerItem(item, desired.id))
    }
  }
  const retireObsoleteConnection = (): void => {
    if (connection.value === undefined) return
    if (
      scrollport.value === connectedScrollport
      && surface.value === connectedSurface
    ) return
    disconnectConnection()
  }

  watch([scrollport, surface], retireObsoleteConnection, { flush: 'sync' })
  watch([scrollport, surface], connect, { flush: 'post', immediate: true })
  watch(
    options.state,
    (value) => {
      if (connection.value === undefined) updateInitialPlan()
      else connection.value.setState(value)
    },
    { flush: 'sync' },
  )
  watch(
    () => toValue(options.overscan),
    (value) => {
      if (connection.value === undefined) updateInitialPlan()
      else connection.value.setOverscan(value)
    },
    { deep: true, flush: 'sync' },
  )
  watch(
    () => toValue(options.viewportInsets),
    (value) => {
      connection.value?.setViewportInsets(value)
    },
    { deep: true, flush: 'sync' },
  )
  onScopeDispose(() => {
    disposed = true
    disconnectConnection()
    frames.clear()
    items.clear()
  })

  /** Changes the state while nothing is connected: the next connection starts from it, and until then the initial plan shows it. */
  const changeState = (
    result: Result<VirtualLayoutMutation<State>, VirtualErrorCode>,
  ): Result<VirtualLayoutMutation<State>, VirtualErrorCode> => {
    if (!result.ok) report(result.error)
    else if (!Object.is(result.value.state, options.state.value)) {
      options.state.value = result.value.state
      options.onStateChange?.(result.value.state)
    }
    return result
  }
  let measurementRefresh: typeof connection.value
  return Object.freeze({
    scrollport,
    surface,
    plan,
    connection,
    registerFrame: (element: HTMLElement): (() => void) => {
      const token = Object.freeze({})
      frameRegistrations.get(element)?.()
      frameRegistrations.delete(element)
      frames.set(element, token)
      if (connection.value !== undefined) {
        frameRegistrations.set(
          element,
          connection.value.registerFrame(element),
        )
      }
      return (): void => {
        if (frames.get(element) !== token) return
        frameRegistrations.get(element)?.()
        frameRegistrations.delete(element)
        frames.delete(element)
      }
    },
    registerItem: (element: HTMLElement, id: ID): (() => void) => {
      const token = Object.freeze({})
      itemRegistrations.get(element)?.()
      itemRegistrations.delete(element)
      items.set(element, Object.freeze({ id, token }))
      if (connection.value !== undefined) {
        itemRegistrations.set(
          element,
          connection.value.registerItem(element, id),
        )
      }
      return (): void => {
        if (items.get(element)?.token !== token) return
        itemRegistrations.get(element)?.()
        itemRegistrations.delete(element)
        items.delete(element)
      }
    },
    measure: (
      measurements: readonly Measurement[],
    ): VirtualizerOperationResult<VirtualLayoutMutation<State>> => {
      if (connection.value !== undefined) return connection.value.measure(measurements)
      if (disposed) return virtualizerNotConnected()
      const state = options.state.value
      // A plan alone names the generation of a state.
      const current = options.strategy.tryQuery(state, { viewport: options.initialViewport ?? { x: 0, y: 0, width: 0, height: 0 } })
      return changeState(current.ok
        ? options.strategy.tryMeasure(state, { generation: current.value.generation, measurements })
        : current)
    },
    mutate: (
      mutation: Mutation,
      mutationOptions?: VirtualizerMutationOptions,
    ): VirtualizerOperationResult<VirtualLayoutMutation<State>> => {
      if (connection.value !== undefined) return connection.value.mutate(mutation, mutationOptions)
      return disposed ? virtualizerNotConnected() : changeState(options.strategy.tryMutate(options.state.value, { mutation }))
    },
    scrollTo: (
      id: ID,
      alignment?: VirtualScrollAlignment,
    ): VirtualizerOperationResult<VirtualPoint> => {
      return connection.value?.scrollTo(id, alignment) ?? virtualizerNotConnected()
    },
    refresh: (): void => {
      connection.value?.refresh()
    },
    refreshItemMeasurements: (): void => {
      const host = connection.value
      if (host === undefined || measurementRefresh === host) return
      measurementRefresh = host
      void nextTick(() => {
        if (measurementRefresh !== host) return
        measurementRefresh = undefined
        if (connection.value === host) host.refreshItemMeasurements()
      })
    },
    flush: (): VirtualizerOperationResult<VirtualLayoutPlan<ID>> => {
      return connection.value?.flush() ?? virtualizerNotConnected()
    },
  })
}

/**
 * A named `div` root is a landmark region; when it is its own scrollport it is also
 * a Tab stop, so keyboard users can scroll it. Authored roles and tab indexes win.
 */
function namedScrollportAttributes(
  attrs: Readonly<Record<string, unknown>>,
  props: { readonly as: PrimitiveAs; readonly asChild: boolean; readonly scrollport: VirtualizerScrollportTarget | null },
): Readonly<Record<string, unknown>> {
  const name = attrs['aria-label'] ?? attrs['aria-labelledby']
  if (typeof name !== 'string' || name.trim() === '' || props.as !== 'div' || props.asChild || attrs['role'] !== undefined) return {}
  return props.scrollport === 'root' && attrs['tabindex'] === undefined && attrs['tabIndex'] === undefined
    ? { role: 'region', tabindex: 0 }
    : { role: 'region' }
}

export const VirtualizerRoot = /* @__PURE__ */ defineComponent({
  name: 'SectileVirtualizerRoot',
  inheritAttrs: false,
  props: {
    defaultState: { type: Object as PropType<object>, required: true },
    strategy: {
      type: Object as PropType<
        VirtualLayoutStrategy<object, StableID, unknown, unknown>
      >,
      required: true,
    },
    scrollport: {
      type: [String, Object] as PropType<VirtualizerScrollportTarget | null>,
      default: 'root',
    },
    overscan: {
      type: [Number, Object] as PropType<number | Partial<VirtualInsets>>,
      default: undefined,
    },
    viewportInsets: {
      type: [Number, Object] as PropType<number | Partial<VirtualInsets>>,
      default: undefined,
    },
    initialViewport: {
      type: Object as PropType<VirtualRect>,
      default: undefined,
    },
    measure: {
      type: Function as PropType<
        VirtualMeasurementResolver<object, StableID, unknown>
      >,
      default: undefined,
    },
    measureBatch: {
      type: Function as PropType<VirtualMeasurementBatchResolver<object, StableID, unknown>>,
      default: undefined,
    },
    measureItems: { type: Boolean, default: undefined },
    as: {
      type: [String, Object, Function] as PropType<PrimitiveAs>,
      default: 'div',
    },
    asChild: { type: Boolean, default: false },
  },
  emits: {
    stateChange: (_state: object): boolean => true,
    planChange: (_plan: VirtualLayoutPlan<StableID>): boolean => true,
    error: (_error: Parameters<VirtualizerErrorHandler>[0]): boolean => true,
  },
  slots: Object as SlotsType<{
    default: (props: VirtualizerRootSlotProps) => VNodeChild
  }>,
  setup(props, { attrs, emit, expose, slots }) {
    const state = shallowRef(props.defaultState)
    let rootElement: HTMLElement | null = null
    const virtualizer = useVirtualizer({
      state,
      strategy: props.strategy,
      overscan: () => props.overscan,
      viewportInsets: () => props.viewportInsets,
      measureItems: () => props.measureItems,
      ...(props.initialViewport === undefined
        ? {}
        : { initialViewport: props.initialViewport }),
      ...(props.measure === undefined ? {} : { measure: props.measure }),
      ...(props.measureBatch === undefined ? {} : { measureBatch: props.measureBatch }),
      onStateChange: (value) => {
        emit('stateChange', value)
      },
      onPlanChange: (value) => {
        emit('planChange', value)
      },
      onError: (error) => {
        emit('error', error)
      },
    })
    const resolveScrollport = (target: VirtualizerScrollportTarget | null): void => {
      virtualizer.scrollport.value = target === 'root'
        ? rootElement
        : target === 'document'
          ? rootElement?.ownerDocument ?? null
          : target
    }
    const setRootElement = (element: unknown): void => {
      rootElement = asHTMLElement(element)
      resolveScrollport(props.scrollport)
    }
    watch(() => props.scrollport, resolveScrollport, { flush: 'sync' })
    watch(
      () => props.defaultState,
      (value) => {
        if (!Object.is(state.value, value)) state.value = value
      },
      { flush: 'sync' },
    )
    let constructionWarningShown = false
    watch(
      () => [props.strategy, props.measure, props.measureBatch, props.initialViewport] as const,
      (value, previous) => {
        if (
          constructionWarningShown
          || value.every((entry, index) => entry === previous[index])
        ) return
        constructionWarningShown = true
        console.warn(
          '[Sectile] Remount to change strategy/measure/initialViewport.',
        )
      },
      { flush: 'sync' },
    )
    const slotProps = computed<VirtualizerRootSlotProps>(() =>
      Object.freeze({
        state: state.value,
        plan: virtualizer.plan.value,
        placements: virtualizer.plan.value?.placements ?? Object.freeze([]),
        scrollTo: virtualizer.scrollTo,
        measure: virtualizer.measure,
        mutate: virtualizer.mutate,
        refresh: virtualizer.refresh,
        refreshItemMeasurements: virtualizer.refreshItemMeasurements,
        flush: virtualizer.flush,
      }),
    )
    provide<VirtualizerContext>(virtualizerContextKey, {
      plan: virtualizer.plan,
      connected: computed(() => virtualizer.connection.value !== undefined),
      surface: virtualizer.surface,
      registerFrame: virtualizer.registerFrame,
      registerItem: virtualizer.registerItem,
    })
    expose(
      shallowReactive({
        get scrollport() {
          return virtualizer.scrollport
        },
        get surface() {
          return virtualizer.surface
        },
        get state() {
          return slotProps.value.state
        },
        get plan() {
          return slotProps.value.plan
        },
        get placements() {
          return slotProps.value.placements
        },
        scrollTo: virtualizer.scrollTo,
        measure: virtualizer.measure,
        mutate: virtualizer.mutate,
        refresh: virtualizer.refresh,
        refreshItemMeasurements: virtualizer.refreshItemMeasurements,
        flush: virtualizer.flush,
      }) satisfies VirtualizerRootExpose,
    )
    return (): VNodeChild =>
      h(
        Primitive,
        mergeProps(attrs, {
          as: props.as,
          asChild: props.asChild,
          elementRef: setRootElement,
          ...namedScrollportAttributes(attrs, props),
          'data-scope': 'virtualizer',
          'data-part': 'root',
        }),
        { default: () => slots['default']?.(slotProps.value) },
      )
  },
})

export const VirtualizerHeader = /* @__PURE__ */ defineComponent({
  name: 'SectileVirtualizerHeader',
  inheritAttrs: false,
  props: {
    as: {
      type: [String, Object, Function] as PropType<PrimitiveAs>,
      default: 'div',
    },
    asChild: { type: Boolean, default: false },
  },
  slots: Object as SlotsType<{ default: () => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const root = useVirtualizerRoot('VirtualizerHeader')
    let element: HTMLElement | null = null
    let unregister: (() => void) | undefined
    const setElement = (value: unknown): void => {
      const next = asHTMLElement(value)
      if (element === next) return
      unregister?.()
      unregister = undefined
      element = next
      if (next !== null) unregister = root.registerFrame(next)
    }
    onBeforeUnmount(() => {
      unregister?.()
      unregister = undefined
      element = null
    })
    return (): VNodeChild => h(
      Primitive,
      mergeProps(attrs, {
        as: props.as,
        asChild: props.asChild,
        elementRef: setElement,
        'data-scope': 'virtualizer',
        'data-part': 'header',
      }),
      { default: () => slots['default']?.() },
    )
  },
})

export const VirtualizerSurface = /* @__PURE__ */ defineComponent({
  name: 'SectileVirtualizerSurface',
  inheritAttrs: false,
  props: {
    as: {
      type: [String, Object, Function] as PropType<PrimitiveAs>,
      default: 'div',
    },
    asChild: { type: Boolean, default: false },
  },
  slots: Object as SlotsType<{
    default: (plan: VirtualLayoutPlan<StableID> | null) => VNodeChild
  }>,
  setup(props, { attrs, slots }) {
    const root = useVirtualizerRoot('VirtualizerSurface')
    const fluidRequested = inject(virtualizerFluidWidthKey, false)
    const fluidWidth = (): boolean => fluidRequested && !root.connected.value
    provide<VirtualizerSurfaceContext>(virtualizerSurfaceContextKey, {
      fluidWidth,
      registerItem: root.registerItem,
    })
    let element: HTMLElement | null = null
    const style = computed(() =>
      root.plan.value === null
        ? Object.freeze({ position: 'relative' })
        : fluidWidth()
          ? Object.freeze({ ...virtualSurfaceStyle(root.plan.value), width: '100%' })
          : virtualSurfaceStyle(root.plan.value),
    )
    const setElement = (value: unknown): void => {
      const next = asHTMLElement(value)
      if (element === next) return
      if (element !== null && root.surface.value === element) {
        root.surface.value = null
      }
      element = next
      if (next !== null) root.surface.value = next
    }
    onBeforeUnmount(() => {
      if (element !== null && root.surface.value === element) {
        root.surface.value = null
      }
      element = null
    })
    return (): VNodeChild =>
      h(
        Primitive,
        mergeProps(attrs, {
          as: props.as,
          asChild: props.asChild,
          elementRef: setElement,
          style: style.value,
          'data-scope': 'virtualizer',
          'data-part': 'surface',
        }),
        { default: () => slots['default']?.(root.plan.value) },
      )
  },
})

export const VirtualizerItem = /* @__PURE__ */ defineComponent({
  name: 'SectileVirtualizerItem',
  inheritAttrs: false,
  props: {
    placement: {
      type: Object as PropType<VirtualPlacement<StableID>>,
      required: true,
    },
    size: { type: String as PropType<VirtualizerItemSize>, default: 'none' },
    as: {
      type: [String, Object, Function] as PropType<PrimitiveAs>,
      default: 'div',
    },
    asChild: { type: Boolean, default: false },
  },
  slots: Object as SlotsType<{
    default: (placement: VirtualPlacement<StableID>) => VNodeChild
  }>,
  setup(props, { attrs, slots }) {
    const surface = useVirtualizerSurface('VirtualizerItem')
    let element: HTMLElement | null = null
    let unregister: (() => void) | undefined
    const sizing = computed<VirtualItemStyleOptions>(() =>
      Object.freeze({
        width: props.size === 'width' || props.size === 'both',
        height: props.size === 'height' || props.size === 'both',
      }),
    )
    const setElement = (value: unknown): void => {
      const next = asHTMLElement(value)
      if (element === next) return
      unregister?.()
      unregister = undefined
      element = next
      if (next !== null) {
        unregister = surface.registerItem(next, props.placement.id)
      }
    }
    onBeforeUnmount(() => {
      unregister?.()
      unregister = undefined
      element = null
    })
    return (): VNodeChild =>
      h(
        Primitive,
        mergeProps(attrs, {
          as: props.as,
          asChild: props.asChild,
          elementRef: setElement,
          style: virtualItemStyle(props.placement, sizing.value),
          'data-scope': 'virtualizer',
          'data-part': 'item',
          'data-index': props.placement.index,
          'data-visible': props.placement.visible ? '' : undefined,
        }),
        { default: () => slots['default']?.(props.placement) },
      )
  },
})

export const VirtualizerFooter = /* @__PURE__ */ defineComponent({
  name: 'SectileVirtualizerFooter',
  inheritAttrs: false,
  props: {
    as: {
      type: [String, Object, Function] as PropType<PrimitiveAs>,
      default: 'div',
    },
    asChild: { type: Boolean, default: false },
  },
  slots: Object as SlotsType<{ default: () => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const root = useVirtualizerRoot('VirtualizerFooter')
    let element: HTMLElement | null = null
    let unregister: (() => void) | undefined
    const setElement = (value: unknown): void => {
      const next = asHTMLElement(value)
      if (element === next) return
      unregister?.()
      unregister = undefined
      element = next
      if (next !== null) unregister = root.registerFrame(next)
    }
    onBeforeUnmount(() => {
      unregister?.()
      unregister = undefined
      element = null
    })
    return (): VNodeChild => h(
      Primitive,
      mergeProps(attrs, {
        as: props.as,
        asChild: props.asChild,
        elementRef: setElement,
        'data-scope': 'virtualizer',
        'data-part': 'footer',
      }),
      { default: () => slots['default']?.() },
    )
  },
})

function useVirtualizerRoot(part: string): VirtualizerContext {
  const root = inject<VirtualizerContext>(virtualizerContextKey)
  if (root === undefined) {
    throw new TypeError(`${part} must be used inside VirtualizerRoot.`)
  }
  return root
}

function useVirtualizerSurface(part: string): VirtualizerSurfaceContext {
  const surface = inject<VirtualizerSurfaceContext>(virtualizerSurfaceContextKey)
  if (surface === undefined) {
    throw new TypeError(`${part} must be used inside VirtualizerSurface.`)
  }
  return surface
}

export function useVirtualizerSurfaceRegistration(
  part: string,
): VirtualizerSurfaceRegistration {
  return useVirtualizerSurface(part)
}

export function asHTMLElement(value: unknown): HTMLElement | null {
  return typeof value === 'object' && value !== null && 'offsetHeight' in value
    ? value as HTMLElement
    : null
}

export function virtualizerNotConnected<T>(): VirtualizerOperationResult<T> {
  return {
    ok: false,
    error: {
      class: 'transition-rejection',
      code: 'virtualizer-not-connected',
      message: 'not connected',
    },
  }
}

export type {
  VirtualInsets,
  VirtualLayoutPlan,
  VirtualLayoutStrategy,
  VirtualMeasurementResolver,
  VirtualPlacement,
  VirtualPoint,
  VirtualRect,
  VirtualScrollAlignment,
  VirtualizerConnection,
  VirtualizerEnvironment,
}

export {
  createAxisMeasurementResolver,
  virtualItemStyle,
  virtualSurfaceStyle,
}
