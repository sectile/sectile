import type { ChartAxisInputValue } from '@sectile/chart/contract'
import type { ChartAxisProps, ChartRootProps } from '@sectile/vue/chart'
import { computed } from 'vue'
import { chartDayData, useChartFormats } from './chart-format'
import type { ChartGrid, ChartTickFormatter } from './chart-painter'
import type { ChartAppearanceProps } from './chart-root'
import type { ChartTooltipGroup } from './chart-tooltip'
import type { ChartMarkStyles, ChartStyles } from './chart.style'

export type FieldOf<Datum, Value> = {
  [Key in keyof Datum]-?: Datum[Key] extends Value ? Key : never;
}[keyof Datum] & string

export type ChartField<Datum> = FieldOf<Datum, ChartAxisInputValue>
export type ChartCategoryField<Datum> = FieldOf<Datum, string | number>
export type ChartValueField<Datum> = FieldOf<Datum, number | null | undefined>
export type ChartAxisOptions = Pick<ChartAxisProps, 'domain' | 'ticks' | 'label' | 'unit'>

export interface ChartFieldSeries<Datum> {
  readonly field: ChartValueField<Datum>
  readonly label?: string
}

export interface CartesianSeriesChartProps<Datum extends object, Kind extends keyof ChartMarkStyles = keyof ChartMarkStyles> {
  readonly data: readonly Datum[]
  readonly series: readonly ChartFieldSeries<NoInfer<Datum>>[]
  /** What tells one row from another. Defaults to its `id`, and to its position when it has none. */
  readonly getId?: ((row: NoInfer<Datum>) => string | number) | undefined
  readonly label: string
  readonly styles?: ChartStyles<Kind, ChartValueField<NoInfer<Datum>>> | undefined
  readonly legend?: boolean | undefined
  readonly animate?: ChartAppearanceProps['animate'] | undefined
  readonly grid?: ChartGrid | undefined
  readonly formatTick?: ChartTickFormatter | undefined
  /** Shows a tooltip for the mark under the pointer, or with `shared` for every series at its axis value. Off by default. */
  readonly tooltip?: boolean | 'shared' | undefined
  readonly tooltipGroup?: ChartTooltipGroup | undefined
}

interface SeriesLayer {
  id: string
  label: string
  data: { id: string; axis: ChartAxisInputValue; value: number | null }[]
}

export function chartAxisValue(value: unknown): value is ChartAxisInputValue {
  return typeof value === 'string' || (typeof value === 'number' && Number.isFinite(value))
    || (value instanceof Date && Number.isFinite(value.getTime()))
}

export function chartRowID(row: object, index: number) {
  const id = 'id' in row ? row.id : undefined
  return typeof id === 'string' || typeof id === 'number' ? id : index
}

function seriesDatumId(field: string, rowId: string | number) {
  return JSON.stringify([field, rowId])
}

export function useCartesianSeries<Datum extends object>(
  props: CartesianSeriesChartProps<Datum>,
  getAxisField: () => ChartField<Datum> | ChartCategoryField<Datum> | undefined,
  getMark: (index: number) => 'bar' | 'line' | 'point',
) {
  const rows = computed(() => {
    const field = getAxisField()
    return props.data.flatMap((row, index) => {
      const axis = field === undefined ? (row as { x?: unknown }).x : row[field]
      if (!chartAxisValue(axis)) return []
      return [{ row, axis, id: props.getId?.(row) ?? chartRowID(row, index) }]
    })
  })

  const layers = computed<SeriesLayer[]>(() => props.series.map(({ field, label = field }) => ({
    id: field,
    label,
    data: rows.value.map(({ row, axis, id }) => {
      const value = row[field]
      return { id: seriesDatumId(field, id), axis, value: typeof value === 'number' && Number.isFinite(value) ? value : null }
    }),
  })))

  const formats = useChartFormats()
  const labels = computed(() => {
    const days = chartDayData(rows.value.flatMap(({ axis }) => axis instanceof Date ? [axis.getTime()] : []), formats.value)
    const dates = formats.value.date(days ? 'numeric' : 'numericTime')
    const numbers = formats.value.number('exact')
    return new Map(layers.value.flatMap(layer => layer.data.flatMap(({ id, axis, value }) => value === null ? [] : [
      [id, `${axis instanceof Date ? dates.format(axis) : axis}, ${layer.label} ${numbers.format(value)}`] as const,
    ])))
  })
  const dom = computed(() => ({
    accessibilityLabel: props.label,
    getAccessibleDatumLabel: (id: string | number) => labels.value.get(String(id)) ?? String(id),
  } satisfies NonNullable<ChartRootProps['dom']>))
  const legend = computed(() => props.series.map(({ field, label }, index) => ({ series: field, label: label ?? field, mark: getMark(index) })))
  const styles = computed(() => {
    const options = props.styles
    if (!options?.byID?.size) return options
    const byID = new Map<string, ChartMarkStyles>()
    for (const { field } of props.series) {
      for (const [id, mark] of options.byID) byID.set(seriesDatumId(field, id), mark)
    }
    return { ...options, byID }
  })

  return { rows, layers, dom, legend, styles }
}
