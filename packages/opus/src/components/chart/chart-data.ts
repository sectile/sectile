import type { ChartAxisProps } from '@sectile/vue/chart'
import { computed, type InjectionKey } from 'vue'
import type { ChartAppearanceProps } from './chart-root'
import type { ChartMarkStyles, ChartStyles } from './chart.style'
import { chartRowID, type ChartAxisOptions, type FieldOf } from './cartesian-series'
import { chartDayData, useChartFormats } from './chart-format'
import type { ChartTooltipDatum, ChartTooltipDetailsGetter } from './chart-tooltip'

export type ChartID = number | string
export type ChartTooltipSlots = { tooltip?(datum: ChartTooltipDatum): unknown }
/** What a chart tells its tooltip of a mark that the definition of the chart does not describe. */
export const chartTooltipDetailsKey: InjectionKey<ChartTooltipDetailsGetter> = Symbol('chartTooltipDetails')
export type ChartAxisSettings = ChartAxisOptions & { readonly scale?: NonNullable<ChartAxisProps['scale']> }
export type ChartFieldAxis<Datum, Value> = ChartAxisSettings & { readonly field?: FieldOf<Datum, Value> }

export interface DataChartProps<Kind extends keyof ChartMarkStyles = keyof ChartMarkStyles> {
  readonly label: string
  readonly styles?: ChartStyles<Kind> | undefined
  readonly animate?: ChartAppearanceProps['animate'] | undefined
  /** Shows a tooltip for the mark under the pointer. Off by default. */
  readonly tooltip?: boolean | undefined
}

export interface ChartRowsProps<Datum extends object, Kind extends keyof ChartMarkStyles = keyof ChartMarkStyles> extends DataChartProps<Kind> {
  readonly data: readonly Datum[]
  /** What tells one row from another. Defaults to its `id`, and to its position when it has none. */
  readonly getId?: ((row: NoInfer<Datum>) => ChartID) | undefined
}

/**
 * Joins the values of a datum into its accessible label, in the chart's locale. `getValues` gives the values of
 * all rows, which decide whether the dates among them need the time of day to tell the rows apart.
 */
export function useChartRowLabel(getValues?: () => readonly unknown[]) {
  const formats = useChartFormats()
  const dateKind = computed(() => {
    const moments = getValues?.().flatMap(value => value instanceof Date ? [value.getTime()] : []) ?? []
    return moments.length === 0 || chartDayData(moments, formats.value) ? 'row' : 'rowTime'
  })
  return (...values: (ChartID | Date)[]) => {
    const { value } = formats
    return values.map(item => item instanceof Date ? value.date(dateKind.value).format(item)
      : typeof item === 'number' ? value.number('exact').format(item) : item).join(', ')
  }
}

export function chartNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

export function chartCategory(value: unknown): value is ChartID {
  return typeof value === 'string' || chartNumber(value)
}

export function chartFieldValue(row: object, field: string): unknown {
  return (row as Record<string, unknown>)[field]
}

export function chartTime(value: unknown) {
  const time = value instanceof Date ? value.getTime() : value
  return chartNumber(time) && Math.abs(time) <= 8_640_000_000_000_000 ? time : undefined
}

export function useChartRows<Datum extends object, Mark extends object>(
  props: ChartRowsProps<Datum>,
  resolve: (row: Datum) => Mark | undefined,
  label: (mark: Mark) => string,
) {
  const rows = computed(() => props.data.flatMap((row, index) => {
    const mark = resolve(row)
    return mark ? [{ ...mark, id: props.getId?.(row) ?? chartRowID(row, index) }] : []
  }))
  const labels = computed(() => new Map(rows.value.map(row => [row.id, label(row)])))
  return { rows, datumLabel: (id: ChartID) => labels.value.get(id) ?? String(id) }
}
