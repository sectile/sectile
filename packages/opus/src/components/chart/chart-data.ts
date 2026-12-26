import type { ChartAxisProps } from '@sectile/vue/chart'
import { computed } from 'vue'
import type { ChartAppearanceProps } from './chart.runtime'
import type { ChartMarkStyles, ChartStyles } from './chart.style'
import { chartRowID, type ChartAxisOptions, type FieldOf } from './cartesian-series'
import { chartDayData, useChartFormats } from './chart-format'
import type { ChartTooltipDatum } from './chart-tooltip'

export type ChartID = number | string
export type ChartTooltipSlots = { tooltip?(datum: ChartTooltipDatum): unknown }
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
  readonly getID?: ((row: NoInfer<Datum>) => ChartID) | undefined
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

/**
 * Updates `slots` so colors follow rows instead of their positions: a row keeps its palette slot
 * while it stays, a row that left releases its slot, and a new row takes the lowest free slot.
 */
export function retainChartColorSlots(slots: Map<ChartID, number>, ids: Iterable<ChartID>) {
  const present = new Set(ids)
  for (const id of slots.keys()) if (!present.has(id)) slots.delete(id)
  const used = new Set(slots.values())
  let free = 0
  for (const id of present) {
    if (slots.has(id)) continue
    while (used.has(free)) free++
    slots.set(id, free)
    used.add(free)
  }
  return slots
}

export function useChartRows<Datum extends object, Mark extends object>(
  props: ChartRowsProps<Datum>,
  resolve: (row: Datum) => Mark | undefined,
  label: (mark: Mark) => string,
) {
  const rows = computed(() => props.data.flatMap((row, index) => {
    const mark = resolve(row)
    return mark ? [{ ...mark, id: props.getID?.(row) ?? chartRowID(row, index) }] : []
  }))
  const labels = computed(() => new Map(rows.value.map(row => [row.id, label(row)])))
  return { rows, datumLabel: (id: ChartID) => labels.value.get(id) ?? String(id) }
}
