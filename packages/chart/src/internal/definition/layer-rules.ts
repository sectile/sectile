import type { StableID } from '@sectile/core'
import type {
  ChartAxisDomain,
  ChartAxisValue,
  ChartBoxSummary,
  ChartCandlestickPrices,
  ChartLayerDefinition,
  ChartValueResolution,
  ChartWaterfallRole,
  NormalizedChartAxisDefinition,
} from '../../contract.js'
import type { ChartResult } from '../../result.js'
import { chartFail } from '../chart.result.js'
import type { ResolvedChartAxis } from '../layout/layout.contracts.js'
import type { ChartDatumColumns, ChartLayer, ChartLayerKind, ChartProfile } from '../model/model.contracts.js'
import type { PlannedBarLayer } from './bar-planner.js'
import type { ResolvedChartLayer } from './definition.contracts.js'

/** What the accessors of a layer give for one datum, before the axes are resolved. */
export interface PendingDatum<ID extends StableID> {
  readonly id: ID
  readonly x?: ChartAxisValue
  readonly y?: ChartAxisValue
  readonly value?: number
  readonly innerRadius?: number
  readonly outerRadius?: number
  readonly end?: number
  readonly start?: number
  readonly role?: ChartWaterfallRole
  readonly delta?: number
  readonly upper?: number
  readonly summary?: ChartBoxSummary
  readonly prices?: ChartCandlestickPrices
  readonly size?: number
}

type ChartLayerDefinitions<ID extends StableID> = { readonly [Definition in ChartLayerDefinition<unknown, ID> as Definition['kind']]: Definition }

export type ChartLayerDefinitionOf<Kind extends ChartLayerKind, ID extends StableID> = ChartLayerDefinitions<ID>[Kind]

export interface PendingLayer<ID extends StableID, Kind extends ChartLayerKind = ChartLayerKind> {
  readonly definition: ChartLayerDefinitionOf<Kind, ID>
  readonly datums: readonly PendingDatum<ID>[]
}

/** The values that layers put on one axis. */
export interface AxisContributions {
  readonly categories: Set<ChartAxisValue> | null
  minimum: number
  maximum: number
  /** The places of cells on an axis whose domain comes from its data, whose edges lie beyond them. */
  cells?: Set<number>
}

export interface ChartLayerAxisSource<ID extends StableID> {
  readonly x: NormalizedChartAxisDefinition<unknown, ID>
  readonly y: NormalizedChartAxisDefinition<unknown, ID>
  readonly xValues: AxisContributions
  readonly yValues: AxisContributions
}

interface AxesByKind<Axes> extends Record<Exclude<ChartLayerKind, 'pie' | 'donut'>, Axes> {
  /** A radial layer has no axes. */
  readonly pie: undefined
  readonly donut: undefined
}

export type AxesOf<Kind extends ChartLayerKind, Axes> = AxesByKind<Axes>[Kind]

export interface ChartLayerSource<ID extends StableID, Kind extends ChartLayerKind = ChartLayerKind> {
  readonly definition: ChartLayerDefinitionOf<Kind, ID>
  readonly data: readonly unknown[]
  readonly size: number
  readonly axes: AxesOf<Kind, ChartLayerAxisSource<ID>>
  readonly maxIDCodeUnits: number
}

export interface ResolvedLayerAxes<ID extends StableID> {
  readonly x: ResolvedChartAxis<ID>
  readonly y: ResolvedChartAxis<ID>
}

export interface CompiledChartLayer<ID extends StableID> {
  readonly model: ChartLayer<ID>
  readonly layer: ResolvedChartLayer<ID>
}

/** How the layers of one kind are read and turned into the model. */
export interface ChartLayerRules<Kind extends ChartLayerKind = ChartLayerKind> {
  /** Reads the data of a layer and adds its values to the axes they lie on. */
  collect<ID extends StableID>(source: ChartLayerSource<ID, Kind>): ChartResult<readonly PendingDatum<ID>[]>
  /** Whether the data of a layer may have gaps, which are rows without a place on the value axis. */
  allowsGaps?<ID extends StableID>(definition: ChartLayerDefinitionOf<Kind, ID>): boolean
  /** Settles what the layers of this kind share, such as the slots of bars, before their axes are resolved. */
  plan?<ID extends StableID>(
    layers: readonly PendingLayer<ID, Kind>[],
    maxIDCodeUnits: number,
    contribute: (axis: ID, value: number) => void,
  ): ChartResult<ReadonlyMap<ID, PlannedBarLayer>>
  /** Widens axes whose domain comes from the data beyond the values on them. */
  widenAxes?<ID extends StableID>(
    contributions: ReadonlyMap<ID, AxisContributions>,
    axes: readonly ResolvedChartAxis<ID>[],
  ): ChartResult<readonly ResolvedChartAxis<ID>[]>
  /** The columns of this kind beside its places on the axes. */
  columns?<ID extends StableID>(definition: ChartLayerDefinitionOf<Kind, ID>, datums: readonly PendingDatum<ID>[]): Partial<ChartDatumColumns>
  compile<ID extends StableID>(
    layer: PendingLayer<ID, Kind>,
    axes: AxesOf<Kind, ResolvedLayerAxes<ID>>,
    plan?: PlannedBarLayer,
  ): ChartResult<CompiledChartLayer<ID>>
}

/** The kinds of layer that a definition may have. */
export type ChartLayerRuleSet = { readonly [Kind in ChartLayerKind]?: ChartLayerRules<Kind> }

export function observe(contributions: AxisContributions, value: ChartAxisValue): void {
  if (contributions.categories !== null) contributions.categories.add(value)
  else {
    const number = value as number
    contributions.minimum = Math.min(contributions.minimum, number)
    contributions.maximum = Math.max(contributions.maximum, number)
  }
}

export function axisValueSource<ID extends StableID>(
  layerAccessor: ((datum: unknown) => unknown) | undefined,
  axis: NormalizedChartAxisDefinition<unknown, ID>,
  canonicalField: 'x' | 'y',
): ChartValueResolution<unknown> {
  const getValue = layerAccessor ?? axis.getValue
  return {
    ...(getValue === undefined ? {} : { getValue: getValue as (datum: unknown) => ChartAxisValue }),
    ...(getValue !== undefined || axis.field === undefined ? {} : { field: axis.field }),
    canonicalField,
    kind: axisValueKind(axis),
  }
}

export function axisValueKind<ID extends StableID>(axis: NormalizedChartAxisDefinition<unknown, ID>): 'numeric' | 'temporal' | 'categorical' {
  if (axis.scale === 'temporal' || axis.categories === 'temporal') return 'temporal'
  return axis.scale === 'categorical' ? 'categorical' : 'numeric'
}

export function resolvedLayer<ID extends StableID>(
  definition: ChartLayerDefinition<unknown, ID>,
  profile: ChartProfile,
  { projection = 'exact', ...details }: Partial<ResolvedChartLayer<ID>> = {},
): ResolvedChartLayer<ID> {
  return Object.freeze({
    id: definition.id,
    kind: definition.kind,
    profile,
    ...(definition.label === undefined ? {} : { label: definition.label }),
    ...(definition.kind === 'pie' || definition.kind === 'donut' ? {} : { xAxis: definition.xAxis, yAxis: definition.yAxis }),
    projection,
    ...details,
  })
}

export function geometryValue<ID extends StableID>(value: ChartAxisValue, axis: ResolvedChartAxis<ID>): number | null {
  if (axis.domain.kind !== 'categorical') return typeof value === 'number' ? value : null
  const slot = categorySlot(value, axis)
  return slot === null ? null : slot + 0.5
}

export function categorySlot(value: ChartAxisValue, axis: { readonly domain: ChartAxisDomain }): number | null {
  if (axis.domain === 'auto' || axis.domain.kind !== 'categorical') return null
  let slots = categoricalSlots.get(axis.domain)
  if (slots === undefined) {
    slots = new Map(axis.domain.values.map((category, index) => [category, index]))
    categoricalSlots.set(axis.domain, slots)
  }
  return slots.get(value) ?? null
}

const categoricalSlots = new WeakMap<object, ReadonlyMap<ChartAxisValue, number>>()

export function validBody(body: { readonly ratio?: number; readonly maximum?: number } | undefined): boolean {
  return body === undefined || (body !== null && typeof body === 'object'
    && (body.ratio === undefined || (finitePositive(body.ratio) && body.ratio <= 1))
    && (body.maximum === undefined || finiteNonNegative(body.maximum)))
}

export function finiteNonNegative(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
}

export function finitePositive(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
}

export function invalidDefinition<T>(message: string): ChartResult<T> {
  return chartFail('construction', 'chart-definition-invalid', message)
}
