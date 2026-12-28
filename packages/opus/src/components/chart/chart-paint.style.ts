import type { ChartFrame } from '@sectile/chart/frame'
import { readCssDuration } from '../../styles/css-duration'
import { chartDash, chartSeriesColor, chartSeriesCount, chartStyleNumber, type ChartStylePresentation } from './chart.style'

/** Reads the theme and the styles of a chart as its canvas has them. */
export function readChartPaintStyle(canvas: HTMLCanvasElement, projection: ChartFrame, configuration?: ChartStylePresentation) {
  const css = getComputedStyle(canvas)
  const read = (name: string) => css.getPropertyValue(name).trim()
  const heatmap = projection.batches.some(batch => batch.type === 'cell')
  const low = heatmap ? read('--opus-chart-heatmap-low') : ''
  const middle = heatmap ? read('--opus-chart-heatmap-mid') : ''
  const high = heatmap ? read('--opus-chart-heatmap-high') : ''
  const palette = Array.from({ length: configuration?.count ?? chartSeriesCount }, (_, index) => read(chartSeriesColor(index, configuration?.count)))
  const inks = new Map(Array.from(configuration?.colorVariables ?? [], ([value, name]) => [value, read(name)] as const))
  const ink = (value: string | undefined, fallback: string) => (value && inks.get(value)) || fallback
  const options = configuration?.options
  const textHeight = chartStyleNumber(options?.axis?.fontSize, Number.parseFloat(css.fontSize))
  const motion = readCssDuration(css, '--opus-motion-standard') !== 0
  return {
    kind: canvas.closest('[data-scope="chart"][data-part="root"]')?.getAttribute('data-opus-chart-kind'),
    palette,
    options,
    ink,
    datumKinds: configuration?.datumKinds,
    pointPaths: new Map<string, Path2D>(),
    customPalette: configuration?.customPalette,
    grid: ink(options?.grid?.stroke, read('--opus-chart-grid')),
    gridWidth: chartStyleNumber(options?.grid?.width, 1),
    gridDash: chartDash(options?.grid?.dash, [3, 4]),
    gridOpacity: chartStyleNumber(options?.grid?.opacity, 1, 1),
    gridCap: options?.grid?.cap ?? 'butt',
    gridJoin: options?.grid?.join ?? 'miter',
    label: read('--opus-chart-label'),
    font: `${css.fontWeight} ${textHeight}px ${css.fontFamily}`,
    direction: css.direction === 'rtl' ? 'rtl' as const : 'ltr' as const,
    textHeight,
    colors: { surface: read('--opus-color-surface'), focus: read('--opus-color-focus') },
    nameColor: read('--opus-color-text'),
    nameChip: `color-mix(in oklab, ${read('--opus-color-surface')} 90%, transparent)`,
    band: read('--opus-chart-inspect-band'),
    bandEdge: read('--opus-chart-inspect-band-edge'),
    waterfall: [read('--opus-chart-rise'), read('--opus-chart-fall'), read('--opus-chart-total')],
    ramp: heatmap ? Array.from({ length: 17 }, (_, index) => index <= 8
      ? `color-mix(in oklab, ${middle} ${index * 12.5}%, ${low})`
      : `color-mix(in oklab, ${high} ${(index - 8) * 12.5}%, ${middle})`) : [],
    histogram: read('--opus-chart-adjoining-bars') === '1',
    rise: read('--opus-chart-rise'),
    fall: read('--opus-chart-fall'),
    // `--opus-motion-standard` at 0s turns every chart animation off, as it does for the rest of Opus.
    motion,
    duration: {
      '--opus-chart-enter-duration': motion ? readCssDuration(css, '--opus-chart-enter-duration') : 0,
      '--opus-chart-update-duration': motion ? readCssDuration(css, '--opus-chart-update-duration') : 0,
      '--opus-chart-leave-duration': motion ? readCssDuration(css, '--opus-chart-leave-duration') : 0,
      '--opus-chart-category-duration': motion ? readCssDuration(css, '--opus-chart-category-duration') : 0,
    },
  }
}

export type ChartPaintStyle = ReturnType<typeof readChartPaintStyle>
