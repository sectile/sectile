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
  numeric: { timeZone: 'UTC' },
  row: { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' },
  medium: { dateStyle: 'medium', timeZone: 'UTC' },
  monthDay: { month: 'numeric', day: 'numeric', timeZone: 'UTC' },
  clock: { hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'UTC' },
} as const satisfies Record<string, Intl.DateTimeFormatOptions>

/** Number and date formats of one locale, built on first use and kept for the life of this object. */
export interface ChartFormats {
  readonly locale: string
  number(kind: keyof typeof numberOptions): Intl.NumberFormat
  date(kind: keyof typeof dateOptions): Intl.DateTimeFormat
}

export function createChartFormats(locale: string): ChartFormats {
  const numbers = new Map<string, Intl.NumberFormat>()
  const dates = new Map<string, Intl.DateTimeFormat>()
  return {
    locale,
    number(kind) {
      let format = numbers.get(kind)
      if (!format) numbers.set(kind, format = new Intl.NumberFormat(locale, numberOptions[kind]))
      return format
    },
    date(kind) {
      let format = dates.get(kind)
      if (!format) dates.set(kind, format = new Intl.DateTimeFormat(locale, dateOptions[kind]))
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

export function useChartFormats(): ComputedRef<ChartFormats> {
  const locale = useChartLocale()
  return computed(() => createChartFormats(locale.value))
}
