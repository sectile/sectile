import type {
  ChartCoordinateDefinition,
  ChartBarPlacement,
  ChartHeatmapReduction,
  ChartLayerDefinition,
  NormalizedChartCoordinateDefinition,
} from '../../contract.js'
import type { ResolvedChartAxis } from '../layout/layout.contracts.js'
import type { ChartModelState, ChartProfile } from '../model/model.contracts.js'
import type { StableID } from '@sectile/core'

export interface ChartDefinition<Datum = unknown, ID extends StableID = StableID> {
  readonly coordinate: ChartCoordinateDefinition<Datum, ID>
  readonly layers: readonly ChartLayerDefinition<Datum, ID>[]
}

export interface ChartHeatmapGeometry {
  readonly xEdges: Float64Array
  readonly yEdges: Float64Array
}

export interface ChartBarBodies {
  readonly slots: readonly Readonly<{ readonly ratio: number; readonly maximum: number }>[]
  readonly gap?: number
}

export interface ResolvedChartLayer<ID extends StableID = StableID> {
  readonly id: ID
  readonly kind: ChartLayerDefinition['kind']
  readonly profile: ChartProfile
  readonly label?: string
  readonly xAxis?: ID
  readonly yAxis?: ID
  readonly projection: 'exact' | 'density' | 'heatmap-aggregate'
  readonly reduction?: ChartHeatmapReduction
  readonly barPlacement?: ChartBarPlacement
  /**
   * Position of a placed bar layer among the slots that share its category axes. Slot `index`
   * covers `[index / count, (index + 1) / count)` of each category band, so a renderer can tell
   * bars of one category group from those of the next.
   */
  readonly barSlot?: Readonly<{ readonly index: number; readonly count: number }>
  /** The bodies of every slot that shares the category axes of this bar layer, in slot order. */
  readonly barBodies?: ChartBarBodies
  /** Compact boundaries between connected observations in an explicitly gapped line. */
  readonly lineRuns?: Uint32Array
  readonly interpolation?: 'step-after'
  readonly sizing?: Readonly<{ readonly maximumRadius: number; readonly domainMaximum: number; readonly largestRadius: number }>
  readonly heatmap?: ChartHeatmapGeometry
  /** `spacing` is the smallest distance between two candles in units of the X axis, and one slot where it has categories. */
  readonly candlestickBody?: Readonly<{ readonly ratio: number; readonly maximum: number; readonly spacing: number }>
}

export interface ChartDefinitionDiagnostics {
  readonly resolvedAxes: number
  readonly resolvedLayers: number
  readonly resolvedDatums: number
}

export interface ChartDefinitionState<ID extends StableID = StableID> {
  readonly coordinate: NormalizedChartCoordinateDefinition<unknown, ID>
  readonly axes: readonly ResolvedChartAxis<ID>[]
  readonly layers: readonly ResolvedChartLayer<ID>[]
  readonly model: ChartModelState<ID>
  readonly diagnostics: ChartDefinitionDiagnostics
}
