import type { ChartTick } from '../../scale.js'
import type { ChartDefinitionState } from '../definition/definition.contracts.js'
import type { ChartAxisLayout, ChartPlotLayout } from '../layout/layout.contracts.js'
import type { ChartTickPrecision } from '../layout/plot.js'
import { CHART_CELL_STRIDE, type ChartProjection, type ChartProjectionBatch, type ChartRadialGuideLayout } from '../projection/project.js'
import type { StableID } from '@sectile/core'

export interface ChartFrameTick<Value extends number | string = number | string> extends ChartTick<Value> {
  /** How far the tick has appeared, from 0 to 1. A tick at rest leaves it out. */
  readonly opacity?: number
  /** The chart no longer has this tick, so what names its value may not know it either. Keep the label it had. */
  readonly leaving?: true
}

export type ChartFrameSpoke = ChartRadialGuideLayout['spokes'][number] & {
  /** How far the spoke has appeared, from 0 to 1. A spoke at rest leaves it out. */
  readonly opacity?: number
}

/**
 * The spokes and rings of a radial chart. A spoke that joins or leaves ends inside the outer ring, on the line between
 * its neighbors, so the rings through all spokes keep their shape.
 */
export interface ChartFrameRadialGuideLayout extends Omit<ChartRadialGuideLayout, 'spokes' | 'ticks'> {
  readonly spokes: readonly ChartFrameSpoke[]
  readonly ticks: readonly ChartFrameTick<number>[]
}

export interface ChartFrameAxisLayout extends Omit<ChartAxisLayout, 'ticks'> {
  readonly ticks: readonly ChartFrameTick[]
  /** The precision of the ticks a motion ends at, since the ticks on their way lie at other distances. */
  readonly precision?: ChartTickPrecision | null
  /** How much of the axis each category has while a motion changes how many there are. */
  readonly slot?: number
}

export interface ChartFramePlotLayout extends Omit<ChartPlotLayout, 'axes'> {
  readonly axes: readonly ChartFrameAxisLayout[]
}

/** Where marks that are on their way out come from. Their indices point into these identities, not into those of the frame. */
export interface ChartFrameDeparture {
  readonly key: string
  readonly identities: readonly StableID[]
  readonly definition?: ChartDefinitionState | undefined
  readonly layerID?: StableID | undefined
}

/** A mark that its batch still draws although the data of the frame no longer has it. */
export interface ChartFrameRetainedMark {
  readonly id: StableID
  /** The definition it was drawn from. */
  readonly definition?: ChartDefinitionState | undefined
}

export type ChartFrameValueRange = readonly [minimum: number, maximum: number]

export type ChartFrameBatch = ChartProjectionBatch & {
  /** Opacity of the whole batch while it joins or leaves. */
  readonly batchOpacity?: number
  /** Opacity of each mark while some of them join or leave. */
  readonly markOpacity?: Float32Array | undefined
  readonly departing?: ChartFrameDeparture | undefined
  /** Marks of the frame before that this batch still draws, by index. */
  readonly retained?: ReadonlyMap<number, ChartFrameRetainedMark> | undefined
  /** Where the axes have the points of a line that ends before them. Its `positions` are what to draw. */
  readonly linePositions?: Float32Array
  /** The values between which cells have their colors on the way. `getChartFrameValueRange` also knows them at rest. */
  readonly valueRange?: ChartFrameValueRange
  /** Candles and bars that change their direction on the way, by index, and whether each rises now. */
  readonly turning?: ReadonlyMap<number, boolean> | undefined
}

/**
 * What a chart shows at one moment. A projection is a frame at rest.
 *
 * A frame on the way is for drawing only. The next frame of the same motion writes its typed arrays again, and
 * hit tests, selection and descriptions belong to the projection it moves to.
 */
export interface ChartFrame extends Omit<ChartProjection, 'layout' | 'radialGuides' | 'batches'> {
  readonly layout?: ChartFramePlotLayout
  readonly radialGuides?: ChartFrameRadialGuideLayout
  readonly batches: readonly ChartFrameBatch[]
  readonly definition?: ChartDefinitionState
  /** Names the layers of a projection that has neither a definition nor layer revisions. */
  readonly layerIDs?: readonly StableID[]
  /** How far a motion has come, from 0 to 1. A frame at rest leaves it out. */
  readonly progress?: number
}

/** The identity index of a mark that only the drawing knows. */
export const DRAWN_ONLY_INDEX = 0xffffffff

/** The datum of a mark, also while the mark leaves. */
export function getChartFrameDatumID(frame: ChartFrame, batch: ChartFrameBatch, index: number): StableID | undefined {
  const identity = batch.identityIndices[index]
  const id = identity === undefined ? undefined : (batch.departing?.identities ?? frame.identities)[identity]
  return id ?? batch.retained?.get(index)?.id
}

/** The definition a batch or one of its marks was drawn from, also while it leaves. */
export function getChartFrameDefinition(frame: ChartFrame, batch: ChartFrameBatch, index?: number): ChartDefinitionState | undefined {
  const retained = index === undefined ? undefined : batch.retained?.get(index)
  return (retained ?? batch.departing ?? frame).definition
}

/** What a batch has to know of a mark of the frame before to draw it on. */
export function retainMark(frame: ChartFrame, batch: ChartFrameBatch, index: number): ChartFrameRetainedMark | undefined {
  const id = getChartFrameDatumID(frame, batch, index)
  return id === undefined ? undefined : { id, definition: getChartFrameDefinition(frame, batch, index) }
}

/**
 * The values between which a host colors the cells of a batch: the least and the greatest one of a batch at rest, and on
 * the way what leads from those of one projection to those of the other. Equal values lie in the middle of their range.
 */
export function getChartFrameValueRange(batch: Extract<ChartFrameBatch, { type: 'cell' }>): ChartFrameValueRange {
  if (batch.valueRange) return batch.valueRange
  let minimum = Number.POSITIVE_INFINITY
  let maximum = Number.NEGATIVE_INFINITY
  for (let index = CHART_CELL_STRIDE - 1; index < batch.cells.length; index += CHART_CELL_STRIDE) {
    const value = batch.cells[index]!
    minimum = Math.min(minimum, value)
    maximum = Math.max(maximum, value)
  }
  if (minimum < maximum) return [minimum, maximum]
  const value = minimum === maximum ? minimum : 0
  const reach = Math.max(1, Math.abs(value)) / 2
  return [value - reach, value + reach]
}

/** The layer of a batch, also while the batch leaves. */
export function getChartFrameLayerID(frame: ChartFrame, batch: ChartFrameBatch): StableID | undefined {
  if (batch.departing) return batch.departing.layerID
  return frame.definition?.layers[batch.layerIndex]?.id ?? frame.layerRevisions?.[batch.layerIndex]?.layerID
    ?? frame.layerIDs?.[batch.layerIndex]
}
