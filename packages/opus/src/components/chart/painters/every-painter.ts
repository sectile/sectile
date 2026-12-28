import type { ChartPainters } from '../chart-painter'
import { paintArcs } from './arcs'
import { paintBars } from './bars'
import { paintCandles } from './candles'
import { paintCells } from './cells'
import { paintLines } from './lines'
import { plotGuides } from './plot-guides'
import { paintPoints } from './points'
import { paintPolygons } from './polygons'
import { radialGuides } from './radial-guides'
import { paintBoxes, paintIntervals, paintNodes, paintTiles, type ChartRectanglePainter } from './rectangles'
import { paintWaterfalls } from './waterfalls'

const paintRectangles: ChartRectanglePainter = (paint, marks) => {
  const { kind } = paint.style
  const layer = marks.layer?.kind
  const painter = kind === 'hierarchy' ? paintTiles
    : kind === 'interval' || layer === 'interval' ? paintIntervals
      : layer === 'waterfall' ? paintWaterfalls
        : layer === 'box' ? paintBoxes
          : paint.plot && (layer === undefined ? marks.batch.hit !== 'exact' : layer === 'bar') ? paintBars : paintNodes
  painter(paint, marks)
}

/** For a chart that can hold any layer. */
export const everyChartPainter: ChartPainters = {
  marks: {
    polyline: paintLines,
    point: paintPoints,
    rectangle: paintRectangles,
    cell: paintCells,
    arc: paintArcs,
    polygon: paintPolygons,
    candle: paintCandles,
  },
  guides: [plotGuides, radialGuides],
}
