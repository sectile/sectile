/** How the text of a field is written: as the field says itself, else as the provider around it says. */
import { computed, type ComputedRef } from 'vue'
import { createDateFieldFormat, type DateFieldFormat, type DateFieldGranularity } from '@sectile/temporal/date-field'
import { createDateTimeFieldFormat, type DateTimeFieldFormat } from '@sectile/temporal/date-time-field'
import { createTimeFieldFormat, type TimeFieldFormat, type TimeFieldPrecision } from '@sectile/temporal/time-field'
import { useTemporalEditingFormatter } from '../temporal-provider.js'

interface FormatProps<Format> {
  /** The input of a browser writes its text itself. */
  readonly native?: boolean | undefined
  readonly format?: Format | undefined
}
interface PreciseFormatProps<Format> extends FormatProps<Format> { readonly precision?: TimeFieldPrecision | undefined }

/** What a field knows of its text. Without a format it is written as in ISO 8601. */
export interface TextStyle<Format> {
  readonly format?: Format
  readonly granularity?: DateFieldGranularity
}

export function useDateStyle(
  props: FormatProps<DateFieldFormat> & { readonly granularity?: DateFieldGranularity | undefined },
): ComputedRef<TextStyle<DateFieldFormat>> {
  const formatter = useTemporalEditingFormatter()
  return computed(() => {
    const { granularity = 'day' } = props
    // A month and a year are written in one way only.
    if (granularity !== 'day') return { granularity }
    return withFormat(props.native === true ? undefined : props.format ?? formatter.dateFieldFormat())
  })
}

export function useTimeStyle(props: PreciseFormatProps<TimeFieldFormat>): ComputedRef<TextStyle<TimeFieldFormat>> {
  const formatter = useTemporalEditingFormatter()
  return usePreciseStyle(props, formatter.timeFieldFormat, (precision) => createTimeFieldFormat({ precision }))
}

export function useDateTimeStyle(props: PreciseFormatProps<DateTimeFieldFormat>): ComputedRef<TextStyle<DateTimeFieldFormat>> {
  const formatter = useTemporalEditingFormatter()
  return usePreciseStyle(props, formatter.dateTimeFieldFormat, plainDateTimeFormat)
}

function usePreciseStyle<Format>(
  props: PreciseFormatProps<Format>,
  resolve: (precision: TimeFieldPrecision) => Format | undefined,
  plain: (precision: TimeFieldPrecision) => Format,
): ComputedRef<TextStyle<Format>> {
  return computed(() => {
    if (props.native === true) return {}
    const { format, precision } = props
    // Without a precision nothing of a value may be lost, and ISO 8601 writes only the parts that a value has.
    return withFormat(format ?? resolve(precision ?? 'millisecond') ?? (precision === undefined ? undefined : plain(precision)))
  })
}

interface DateTimePickerStyle {
  readonly format?: DateTimeFieldFormat
  readonly dateFormat?: DateFieldFormat
  readonly timeFormat?: TimeFieldFormat
}

/** A picker of a day and a time shows both together in one input, and each of them in an input of its own. */
export function useDateTimePickerStyle(props: PreciseFormatProps<DateTimeFieldFormat>, ranged = false): ComputedRef<DateTimePickerStyle> {
  const formatter = useTemporalEditingFormatter()
  return computed(() => {
    const { precision } = props, shown = precision ?? 'millisecond'
    // Formats that somebody chose come before those that only follow from the language.
    const chosen = props.format ?? formatter.dateTimeFieldFormat(shown, false)
    const common = chosen ?? (ranged && precision === undefined ? undefined
      : formatter.dateTimeFieldFormat(shown) ?? (precision === undefined ? undefined : plainDateTimeFormat(precision)))
    const date = chosen?.date ?? formatter.dateFieldFormat(false) ?? common?.date ?? (ranged ? formatter.dateFieldFormat() : undefined)
    const time = chosen?.time ?? formatter.timeFieldFormat(shown, false) ?? common?.time ?? (ranged ? formatter.timeFieldFormat(shown) : undefined)
    return {
      ...(common === undefined ? {} : { format: common }),
      ...(date === undefined ? {} : { dateFormat: date }),
      ...(time === undefined ? {} : { timeFormat: time }),
    }
  })
}

function withFormat<Format>(format: Format | undefined): TextStyle<Format> { return format === undefined ? {} : { format } }

/** ISO 8601 with a fixed number of parts. */
export function plainDateTimeFormat(precision: TimeFieldPrecision): DateTimeFieldFormat {
  return createDateTimeFieldFormat({
    date: createDateFieldFormat({ order: ['year', 'month', 'day'] }), time: createTimeFieldFormat({ precision }), separator: 'T',
  })
}
