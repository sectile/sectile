import { useTemporalFormatter } from '@sectile/vue/temporal/temporal-provider'
import { computed, type ComputedRef } from 'vue'
import { defaultTemporalFormatting } from '../temporal/temporal-display'

const numberOptions = {
  plain: undefined,
  rounded: { maximumSignificantDigits: 6 },
  exact: { maximumSignificantDigits: 12 },
  decimal: { maximumFractionDigits: 6 },
  signed: { maximumSignificantDigits: 6, signDisplay: 'exceptZero' },
  percent: { style: 'percent', maximumFractionDigits: 1 },
} as const satisfies Record<string, Intl.NumberFormatOptions | undefined>

const dateOptions = {
  numeric: {},
  row: { year: 'numeric', month: 'short', day: 'numeric' },
  medium: { dateStyle: 'medium' },
  monthDay: { month: 'numeric', day: 'numeric' },
  clock: { hour: '2-digit', minute: '2-digit', second: '2-digit' },
} as const satisfies Record<string, Intl.DateTimeFormatOptions>

/** The locale and time zone of all chart text, taken from the temporal provider rather than the Opus locale; the axis labels read the same two values. */
export interface ChartFormatting { readonly locale: string; readonly timeZone: string }

/** Number and date formats of one locale and time zone, built on first use and kept for the life of this object. */
export interface ChartFormats extends ChartFormatting {
  number(kind: keyof typeof numberOptions): Intl.NumberFormat
  date(kind: keyof typeof dateOptions): Intl.DateTimeFormat
}

export function createChartFormats({ locale, timeZone }: ChartFormatting): ChartFormats {
  const numbers = new Map<string, Intl.NumberFormat>()
  const dates = new Map<string, Intl.DateTimeFormat>()
  return {
    locale,
    timeZone,
    number(kind) {
      let format = numbers.get(kind)
      if (!format) numbers.set(kind, format = new Intl.NumberFormat(locale, numberOptions[kind]))
      return format
    },
    date(kind) {
      let format = dates.get(kind)
      if (!format) dates.set(kind, format = new Intl.DateTimeFormat(locale, { ...dateOptions[kind], timeZone }))
      return format
    },
  }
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
