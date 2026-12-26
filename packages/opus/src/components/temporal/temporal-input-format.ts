import { createDateFieldFormat, type DateFieldFormat, type DateFieldFormatOptions } from '@sectile/temporal/date-field'
import { createDateTimeFieldFormat, type DateTimeFieldFormat, type DateTimeFieldFormatOptions, type DateTimeRange, type DateTimeValue } from '@sectile/temporal/date-time-field'
import { createTimeFieldFormat, type TimeFieldFormat, type TimeFieldHourCycle, type TimeFieldPrecision } from '@sectile/temporal/time-field'
import { inheritFormComponentMetadata } from '@sectile/vue/form-boundary'
import type { DateTimePickerRoot } from '@sectile/vue/temporal/date-time-picker'
import type { DateTimeRangePickerRoot } from '@sectile/vue/temporal/date-time-range-picker'
import { TemporalProvider, useTemporalEditingFormatter, useTemporalFormatter, type TemporalEditingFormats, type TemporalFormatter } from '@sectile/vue/temporal/temporal-provider'
import { computed, defineComponent, h, inject, type Component, type ComputedRef, type InjectionKey, type PropType } from 'vue'
import { forwardRequestClose } from '../overlay/overlay.events'
import { defaultTemporalFormatting } from './temporal-display'
import { provideTemporalEditingPrecision } from './temporal.input'

export interface TemporalInputFormats {
  date?: {
    order?: DateFieldFormatOptions['order']
    separator?: string
  } | undefined
  time?: {
    hourCycle?: TimeFieldHourCycle
    separator?: string
    fractionSeparator?: string
    dayPeriodPosition?: 'before' | 'after'
    dayPeriods?: readonly [string, string]
  } | undefined
  dateTime?: Pick<DateTimeFieldFormatOptions, 'order' | 'separator'> | undefined
}

export const temporalInputFormatsKey: InjectionKey<ComputedRef<TemporalInputFormats | undefined>> =
  Symbol('TemporalInputFormats')

function dateFormat(base: DateFieldFormat, options: TemporalInputFormats['date']) {
  if (!options) return base
  const { order, separator } = options
  return createDateFieldFormat({
    order: order ?? base.order,
    literals: separator === undefined ? base.literals : ['', separator, separator, ''],
    digits: base.digits,
  })
}

function localDayPeriods(locale: string): readonly [string, string] {
  const format = new Intl.DateTimeFormat(locale, { hour: 'numeric', hourCycle: 'h12', timeZone: 'UTC' })
  const period = (hour: number) => format.formatToParts(Date.UTC(2026, 0, 1, hour)).find(part => part.type === 'dayPeriod')?.value
  return [period(9) ?? 'AM', period(21) ?? 'PM']
}

function timeFormat(base: TimeFieldFormat, options: TemporalInputFormats['time'], locale: string) {
  if (!options) return base
  const hourCycle = options.hourCycle ?? base.hourCycle
  const halfDay = hourCycle === 'h11' || hourCycle === 'h12'
  const position = options.dayPeriodPosition ?? (base.order[0] === 'dayPeriod' ? 'before' : 'after')
  const order = base.order.filter(part => part !== 'dayPeriod')
  const parts = halfDay ? position === 'before' ? ['dayPeriod', ...order] as const : [...order, 'dayPeriod'] as const : order
  const literals = parts.map((part, index) => {
    const previous = parts[index - 1]
    const baseIndex = base.order.indexOf(part)
    const inherited = baseIndex >= 0 && base.order[baseIndex - 1] === previous ? base.literals[baseIndex] : undefined
    if (previous === undefined) return inherited ?? ''
    if (part === 'dayPeriod' || previous === 'dayPeriod') return inherited ?? ' '
    if (part === 'millisecond') return options.fractionSeparator ?? inherited ?? '.'
    return options.separator ?? inherited ?? ':'
  })
  literals.push(parts.at(-1) === base.order.at(-1) ? base.literals.at(-1) ?? '' : '')
  return createTimeFieldFormat({
    precision: base.precision,
    hourCycle,
    order: parts,
    literals,
    digits: base.digits,
    ...(halfDay ? { dayPeriods: options.dayPeriods ?? base.dayPeriods ?? localDayPeriods(locale) } : {}),
  })
}

function createEditingFormats(base: TemporalFormatter, options: TemporalInputFormats): TemporalEditingFormats {
  const baseDate = base.dateFieldFormat()
  const date = options.date && baseDate.ok ? dateFormat(baseDate.value, options.date) : undefined
  const time: Partial<Record<TimeFieldPrecision, TimeFieldFormat>> = {}
  const dateTime: Partial<Record<TimeFieldPrecision, DateTimeFieldFormat>> = {}
  for (const precision of ['minute', 'second', 'millisecond'] as const) {
    if (options.time) {
      const baseTime = base.timeFieldFormat(precision)
      if (baseTime.ok) time[precision] = timeFormat(baseTime.value, options.time, base.locale)
    }
    const baseDateTime = base.dateTimeFieldFormat(precision)
    if (!baseDateTime.ok) continue
    const format = baseDateTime.value
    dateTime[precision] = createDateTimeFieldFormat({
      date: date ?? format.date,
      time: timeFormat(format.time, options.time, base.locale),
      order: options.dateTime?.order ?? format.order,
      separator: options.dateTime?.separator ?? format.separator,
    })
  }
  return { ...(date === undefined ? {} : { date }), time, dateTime }
}

export const TemporalInputFormatProvider = /* @__PURE__ */ defineComponent({
  setup(_, { slots }) {
    const formats = inject(temporalInputFormatsKey, undefined)
    const formatter = useTemporalFormatter()
    const editingFormats = computed(() => formats?.value && formatter.value
      ? createEditingFormats(formatter.value, formats.value)
      : undefined)
    return () => {
      const value = editingFormats.value
      return h(TemporalProvider, value === undefined ? {} : { editingFormats: value }, slots)
    }
  },
})

type DateTimeRoot = typeof DateTimePickerRoot | typeof DateTimeRangePickerRoot

const SplitDateFormatProvider = /* @__PURE__ */ defineComponent({
  setup(_, { slots }) {
    const formatter = useTemporalEditingFormatter()
    // Another object asks the picker for a new connection, so it stays the same while the format does.
    const editingFormats = computed(() => {
      const date = formatter.dateFieldFormat()
      return date === undefined ? {} : { date }
    })
    return () => h(TemporalProvider, { editingFormats: editingFormats.value }, slots)
  },
})

function pickerInputPrecision(value: DateTimeValue | DateTimeRange | null | undefined, requested: TimeFieldPrecision): TimeFieldPrecision {
  if (!value || requested === 'millisecond') return requested
  const times = 'start' in value ? [value.start.time, value.end.time] : [value.time]
  if (times.some(time => time.millisecond !== 0)) return 'millisecond'
  return times.some(time => time.second !== 0) ? 'second' : requested
}

export function timeChoiceFormats(format: TimeFieldFormat): NonNullable<TemporalEditingFormats['time']> {
  const formats: Partial<Record<TimeFieldPrecision, TimeFieldFormat>> = { [format.precision]: format }
  const order = [...format.order]
  const literals = [...format.literals]
  // A picker can require finer choices to honor a bound even with a coarser editor format.
  for (const [part, after, separator] of [['second', 'minute', ':'], ['millisecond', 'second', '.']] as const) {
    if (order.includes(part)) continue
    const index = order.indexOf(after) + 1
    order.splice(index, 0, part)
    literals.splice(index, 0, separator)
    formats[part] = createTimeFieldFormat({
      precision: part, hourCycle: format.hourCycle, digits: format.digits,
      ...(format.dayPeriods ? { dayPeriods: format.dayPeriods } : {}),
      order, literals,
    })
  }
  return formats
}

export function withPickerInputPrecision<Root extends DateTimeRoot>(root: Root): Root {
  return defineComponent({
    inheritAttrs: false,
    ...inheritFormComponentMetadata(root),
    props: { precision: { type: String as PropType<TimeFieldPrecision>, default: 'minute' } },
    setup(props, { attrs, slots, expose }) {
      const picker = forwardRequestClose(expose)
      const formatter = useTemporalFormatter()
      const precision = computed((previous?: { requested: TimeFieldPrecision; effective: TimeFieldPrecision }) => {
        const value = (attrs['modelValue'] === undefined ? attrs['defaultValue'] ?? attrs['default-value'] : attrs['modelValue']) as DateTimeValue | DateTimeRange | null | undefined
        const requested = props.precision
        return { requested, effective: !value && previous?.requested === requested ? previous.effective : pickerInputPrecision(value, requested) }
      })
      const inputPrecision = () => precision.value.effective

      provideTemporalEditingPrecision(inputPrecision)
      const renderPicker = () => h(root as Component, { ...attrs, ref: picker, precision: inputPrecision() }, slots)
      const renderWithDateFormat = () => h(SplitDateFormatProvider, null, { default: renderPicker })
      return () => formatter.value ? renderWithDateFormat() : h(TemporalProvider, {
        formatting: defaultTemporalFormatting,
      }, { default: renderWithDateFormat })
    },
  }) as unknown as Root
}
