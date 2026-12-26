import { useTemporalFormatter } from '@sectile/vue/temporal/temporal-provider'
import { computed, type ComputedRef } from 'vue'
import { defaultTemporalFormatting } from '../temporal/temporal-display'

const numberOptions = {
  /** Values read back from the drawing, which holds about seven digits. */
  rounded: { maximumSignificantDigits: 6 },
  /** Values of the data. Twelve digits keep them whole and leave out the noise of floating-point sums. */
  exact: { maximumSignificantDigits: 12 },
  decimal: { maximumFractionDigits: 6 },
  signed: { maximumSignificantDigits: 12, signDisplay: 'exceptZero' },
  percent: { style: 'percent', maximumFractionDigits: 1 },
} as const satisfies Record<string, Intl.NumberFormatOptions>

const clock = { hour: '2-digit', minute: '2-digit' } as const

const dateOptions = {
  year: { year: 'numeric' },
  numeric: { year: 'numeric', month: 'numeric', day: 'numeric' },
  numericTime: { year: 'numeric', month: 'numeric', day: 'numeric', ...clock },
  row: { year: 'numeric', month: 'short', day: 'numeric' },
  rowTime: { year: 'numeric', month: 'short', day: 'numeric', ...clock },
  medium: { dateStyle: 'medium' },
  mediumTime: { dateStyle: 'medium', timeStyle: 'short' },
} as const satisfies Record<string, Intl.DateTimeFormatOptions>

/** The locale and time zone of all chart text, taken from the temporal provider rather than the Opus locale; the axis labels read the same two values. */
export interface ChartFormatting { readonly locale: string; readonly timeZone: string }

/** The parts a moment on a time axis is written with. */
export interface ChartMoment {
  readonly year?: boolean
  readonly date: boolean
  readonly clock: 'minute' | 'second' | 'millisecond' | null
}

/** Number and date formats of one locale and time zone, built on first use and kept for the life of this object. */
export interface ChartFormats extends ChartFormatting {
  number(kind: keyof typeof numberOptions): Intl.NumberFormat
  /** Numbers written out to a number of decimals. */
  decimals(fractionDigits: number): Intl.NumberFormat
  /** Shortened numbers, such as 1.2M, that keep so many digits. */
  compact(significantDigits: number): Intl.NumberFormat
  date(kind: keyof typeof dateOptions): Intl.DateTimeFormat
  moment(parts: ChartMoment): Intl.DateTimeFormat
}

export function createChartFormats({ locale, timeZone }: ChartFormatting): ChartFormats {
  const numbers = new Map<string, Intl.NumberFormat>()
  const dates = new Map<string, Intl.DateTimeFormat>()
  function number(key: string, options: Intl.NumberFormatOptions) {
    let format = numbers.get(key)
    if (!format) numbers.set(key, format = new Intl.NumberFormat(locale, options))
    return format
  }
  function date(key: string, options: Intl.DateTimeFormatOptions) {
    let format = dates.get(key)
    if (!format) dates.set(key, format = new Intl.DateTimeFormat(locale, { ...options, timeZone }))
    return format
  }
  return {
    locale,
    timeZone,
    number: kind => number(kind, numberOptions[kind]),
    decimals: fractionDigits => number(`decimals:${fractionDigits}`, { maximumFractionDigits: fractionDigits }),
    compact: significantDigits => number(`compact:${significantDigits}`, { notation: 'compact', maximumSignificantDigits: significantDigits }),
    date: kind => date(kind, dateOptions[kind]),
    moment: parts => date(`moment:${parts.year === true}:${parts.date}:${parts.clock}`, {
      ...(parts.year ? { year: 'numeric' } : {}),
      ...(parts.date ? { month: 'numeric', day: 'numeric' } : {}),
      ...(parts.clock ? clock : {}),
      ...(parts.clock === 'second' || parts.clock === 'millisecond' ? { second: '2-digit' } : {}),
      ...(parts.clock === 'millisecond' ? { fractionalSecondDigits: 3 } : {}),
    }),
  }
}

const hour = 3_600_000
export const chartDay = 24 * hour

/**
 * Whether moments stand for days, so that the time of day says nothing about them: they start a day, in UTC as
 * a date without a time does or in the zone of the chart, and lie whole days apart, give or take a clock change.
 * It stops at the first one that does not, so only data of days is read to its end.
 */
export function chartDayData(moments: Iterable<number>, { timeZone }: ChartFormatting) {
  let first: number | undefined
  for (const moment of moments) {
    if (first === undefined) {
      first = moment
      if (moment % chartDay !== 0 && new Intl.DateTimeFormat('en-US',
        { hourCycle: 'h23', hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone }).format(moment) !== '00:00:00') return false
      continue
    }
    const rest = Math.abs(moment - first) % chartDay
    if (rest > hour && rest < chartDay - hour) return false
  }
  return first !== undefined
}

/**
 * The locale of all chart text: the app's temporal locale, which the axis labels follow, or English.
 * The host's own locale never reaches a chart, so server and client render the same text.
 */
export function useChartLocale(): ComputedRef<string> {
  const temporal = useTemporalFormatter()
  return computed(() => temporal.value?.locale ?? defaultTemporalFormatting.locale)
}

/** Instants render in the app's temporal time zone, as the axis labels do, or UTC; never the host's. */
export function useChartFormats(): ComputedRef<ChartFormats> {
  const temporal = useTemporalFormatter()
  const locale = useChartLocale()
  const timeZone = computed(() => temporal.value?.timeZone ?? defaultTemporalFormatting.timeZone)
  return computed(() => createChartFormats({ locale: locale.value, timeZone: timeZone.value }))
}
