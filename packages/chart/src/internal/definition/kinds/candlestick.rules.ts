import type { StableID } from '@sectile/core'
import { tryResolveChartIdentity, tryResolveChartValue, type ChartAxisValue, type ChartCandlestickPrices } from '../../../contract.js'
import type { ChartResult } from '../../../result.js'
import { chartOK } from '../../chart.result.js'
import type { ChartLayer } from '../../model/model.contracts.js'
import {
  axisValueSource, type ChartLayerRules, type ChartLayerSource, type CompiledChartLayer, geometryValue, invalidDefinition, observe,
  type PendingDatum, type PendingLayer, type ResolvedLayerAxes, resolvedLayer, validBody,
} from '../layer-rules.js'

export const candlestickLayerRules: ChartLayerRules<'candlestick'> = {
  collect: collectCandlestick,
  columns(_, datums) {
    const prices = new Float64Array(datums.length * 4)
    datums.forEach((datum, index) => { prices.set(datum.prices as ChartCandlestickPrices, index * 4) })
    return { prices }
  },
  compile: compileCandlestick,
}

function collectCandlestick<ID extends StableID>(
  { definition, data, size, axes: { x: xAxis, y: yAxis, xValues, yValues }, maxIDCodeUnits }: ChartLayerSource<ID, 'candlestick'>,
): ChartResult<readonly PendingDatum<ID>[]> {
  if (xAxis.scale === 'logarithmic' || yAxis.scale !== 'linear') {
    return invalidDefinition('Candlesticks require a linear, temporal or categorical X axis and a linear Y axis.')
  }
  if (!validBody(definition.body)) {
    return invalidDefinition('Candlestick body ratio must be in (0, 1] and its maximum width finite and non-negative.')
  }
  const { getID, getX, getOpen, getHigh, getLow, getClose } = definition
  const output: PendingDatum<ID>[] = []
  const xSource = axisValueSource(getX, xAxis, 'x')
  const price = (getValue: ((datum: unknown) => number) | undefined, field: string) =>
    ({ ...(getValue === undefined ? { field } : { getValue }), canonicalField: 'y', kind: 'numeric' } as const)
  const sources = [price(getOpen, 'open'), price(getHigh, 'high'), price(getLow, 'low'), price(getClose, 'close')]
  for (let index = 0; index < size; index++) {
    const datum = data[index]
    const id = tryResolveChartIdentity(datum, getID, maxIDCodeUnits)
    if (!id.ok) return id
    const x = tryResolveChartValue(datum, xSource)
    if (!x.ok) return x
    const prices: number[] = []
    for (const source of sources) {
      const value = tryResolveChartValue(datum, source)
      if (!value.ok) return value
      prices.push(value.value as number)
    }
    const [open, high, low, close] = prices as [number, number, number, number]
    if (low > Math.min(open, close) || high < Math.max(open, close)) {
      return invalidDefinition('Candlestick open and close must lie between its low and high.')
    }
    observe(xValues, x.value)
    observe(yValues, low)
    observe(yValues, high)
    output.push(Object.freeze({ id: id.value, x: x.value, y: close, prices: Object.freeze([open, high, low, close] as const) }))
  }
  return chartOK(Object.freeze(output))
}

function compileCandlestick<ID extends StableID>(
  { definition, datums }: PendingLayer<ID, 'candlestick'>, axes: ResolvedLayerAxes<ID>,
): ChartResult<CompiledChartLayer<ID>> {
  // A zero-width segment from low to high selects each candle by its X and price range.
  const data = datums.map((datum) => {
    const x = geometryValue(datum.x as ChartAxisValue, axes.x)
    const [, high, low] = datum.prices as ChartCandlestickPrices
    return Object.freeze({ id: datum.id, x1: x, y1: low, x2: x, y2: high })
  })
  if (data.some((datum) => datum.x1 === null)) return invalidDefinition('Candlestick X values must be finite.')
  let spacing = Number.POSITIVE_INFINITY
  for (let index = 1; index < data.length; index++) {
    spacing = Math.min(spacing, (data[index]?.x1 as number) - (data[index - 1]?.x1 as number))
  }
  if (spacing <= 0) return invalidDefinition('Candlestick X values must increase.')
  // Every category has a slot of its own, whether or not candles stand in the ones beside it.
  if (axes.x.scale === 'categorical') spacing = 1
  const candlestickBody = Object.freeze({ ratio: definition.body?.ratio ?? 0.64, maximum: definition.body?.maximum ?? 14, spacing })
  return chartOK({
    model: Object.freeze({ id: definition.id, profile: 'cartesian-segment', data: Object.freeze(data) }) as ChartLayer<ID>,
    layer: resolvedLayer(definition, 'cartesian-segment', { candlestickBody }),
  })
}
