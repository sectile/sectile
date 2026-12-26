import { unwrap } from '@sectile/core/result'
import type { TemporalResult } from '../error.js'
import { checkFieldValue, prepareField } from '../internal/field-transition.js'
import { fail, ok } from '../internal/foundation.js'
import { addTimeMilliseconds, compareTimeValues, createTimeValue, timeToMilliseconds, tryCreateTimeRange, tryCreateTimeValue, type TimeRange, type TimeValue } from '../values/time.js'
import type { TimeFieldPolicies } from '../fields/time-field.js'
import { createTimeFieldFormat, formatTimeFieldValue, PART_LENGTHS, timeField, timeFieldFormatLayouts, type TimeFieldFormat, type TimeFieldFormatPart, type TimeFieldPrecision } from '../fields/time-format.js'

export function timeChoicePrecision(configured: TimeFieldPrecision, ...values: readonly (TimeValue | null | undefined)[]): TimeFieldPrecision {
  if (configured === 'millisecond' || values.some(value => (value?.millisecond ?? 0) !== 0)) return 'millisecond'
  if (configured === 'second' || values.some(value => (value?.second ?? 0) !== 0)) return 'second'
  return 'minute'
}

export interface TimePickerOptions extends Pick<TimeFieldPolicies, 'min' | 'max'> {
  readonly format?: TimeFieldFormat
}
interface TimePickerChoiceIdentity {
  readonly id: number
  readonly label: string
}
export type TimePickerChoice = TimePickerChoiceIdentity & (
  | { readonly value: TimeValue; readonly disabled: false }
  | { readonly value: null; readonly disabled: true }
)
export interface TimePickerColumn {
  readonly part: TimeFieldFormatPart
  readonly selected: number | null
  readonly choices: readonly TimePickerChoice[]
}
export interface TimePickerState {
  readonly value: TimeValue | null
  readonly columns: readonly TimePickerColumn[]
}
/** Immutable part-choice model. Text editing, open state and navigation keep their existing owners. */
export interface TimePicker {
  readonly format: TimeFieldFormat
  readonly columns: readonly TimePickerColumnIdentity[]
  resolve(value?: TimeValue | null): TemporalResult<TimePickerState>
  select(value: TimeValue | null, part: TimeFieldFormatPart, choiceId: number): TemporalResult<TimeValue>
}
interface Choice { readonly id: number; readonly label: string }
export interface TimePickerColumnIdentity { readonly part: TimeFieldFormatPart; readonly choices: readonly Choice[] }
const choiceLabels = /* @__PURE__ */ new WeakMap<TimeFieldFormat, readonly TimePickerColumnIdentity[]>()

export function createTimePicker(options: TimePickerOptions = {}): TimePicker {
  return unwrap(tryCreateTimePicker(options))
}
export function tryCreateTimePicker(options: TimePickerOptions = {}): TemporalResult<TimePicker> {
  const format = options.format ?? createTimeFieldFormat({ precision: 'minute' })
  const setup = prepareField(timeField, { format }, options)
  if (!setup.ok) return setup
  const { notation, rules } = setup.value
  const midnight = createTimeValue(0), quantum = PART_LENGTHS[format.precision], day = format.dayPeriods === undefined ? 24 : 12
  const lower = Math.ceil(timeToMilliseconds(rules.min ?? midnight) / quantum) * quantum
  const upper = Math.floor(timeToMilliseconds(rules.max ?? createTimeValue(23, 59, 59, 999)) / quantum) * quantum
  const hasCandidates = lower <= upper
  const first = hasCandidates ? unwrap(addTimeMilliseconds(midnight, lower)) : midnight
  const last = hasCandidates ? unwrap(addTimeMilliseconds(midnight, upper)) : midnight
  let columns = choiceLabels.get(format)
  if (columns === undefined) {
    columns = createChoiceColumns(format)
    choiceLabels.set(format, columns)
  }
  const availableColumns = columns
  /** The time that a choice starts from, when the format can write it. */
  const sourceOf = (value: TimeValue | null): TemporalResult<TimeValue> => {
    const source = value === null ? ok(first) : timeField.normalize(value)
    const written = source.ok ? notation.write(source.value) : source
    return written.ok ? source : written
  }
  const choiceOf = (value: TimeValue, part: TimeFieldFormatPart): number =>
    part === 'dayPeriod' ? Number(value.hour >= 12) : part === 'hour' ? value.hour % day : value[part]
  const choose = (source: TimeValue, part: TimeFieldFormatPart, id: number): TemporalResult<TimeValue> => {
    const candidate = createTimeValue(
      part === 'dayPeriod' ? source.hour % 12 + 12 * id : part === 'hour' ? source.hour - source.hour % day + id : source.hour,
      part === 'minute' ? id : source.minute, part === 'second' ? id : source.second, part === 'millisecond' ? id : source.millisecond,
    )
    const ticks = timeToMilliseconds(candidate)
    const bounded = !hasCandidates ? candidate : ticks < lower ? first : ticks > upper ? last : candidate
    // The smaller parts follow into the bounds. The chosen part and the larger ones stay as they are.
    const follows = availableColumns.every(({ part: other }) =>
      PART_LENGTHS[other] < PART_LENGTHS[part] || choiceOf(bounded, other) === choiceOf(candidate, other))
    const taken = checkFieldValue(setup.value, follows ? bounded : candidate)
    return taken.ok ? ok(taken.value!) : taken
  }
  return ok(Object.freeze({
    format, columns: availableColumns,
    resolve(value: TimeValue | null = null): TemporalResult<TimePickerState> {
      const source = sourceOf(value)
      if (!source.ok) return source
      return ok(Object.freeze({ value: value === null ? null : source.value, columns: Object.freeze(availableColumns.map(({ part, choices }) => Object.freeze({
        part, selected: value === null ? null : choiceOf(source.value, part),
        choices: Object.freeze(choices.map((choice): TimePickerChoice => {
          const taken = choose(source.value, part, choice.id)
          return Object.freeze(taken.ok ? { ...choice, value: taken.value, disabled: false } : { ...choice, value: null, disabled: true })
        })),
      }))) }))
    },
    select(value: TimeValue | null, part: TimeFieldFormatPart, choiceId: number): TemporalResult<TimeValue> {
      const column = availableColumns.find(column => column.part === part)
      if (column === undefined) return fail('transition-rejection', 'invalid-time-picker-part', 'Time picker part must be present in its admitted format.')
      if (!Number.isSafeInteger(choiceId) || choiceId < 0 || choiceId >= column.choices.length) return fail('transition-rejection', 'invalid-time-picker-choice', 'Time picker choice must be an ID from its part column.')
      const source = sourceOf(value)
      return source.ok ? choose(source.value, part, choiceId) : source
    },
  }))
}

export type TimeRangePickerEndpoint = 'start' | 'end'
/** Endpoints chosen so far. A range exists once both are chosen. */
export interface TimeRangePickerDraft { readonly start: TimeValue | null; readonly end: TimeValue | null }
export interface TimeRangePickerUpdate { readonly draft: TimeRangePickerDraft; readonly value: TimeRange | null }
/**
 * Part-choice model for both endpoints of a time range. Each endpoint is bounded by the policies
 * and by the other endpoint, so every choice keeps the start at or before the end.
 */
export interface TimeRangePicker {
  readonly format: TimeFieldFormat
  /** Admit endpoints, dropping one outside the policies and an end before the start. */
  draft(start?: TimeValue | null, end?: TimeValue | null): TimeRangePickerDraft
  /** The choice model for one endpoint of an admitted draft. */
  endpoint(draft: TimeRangePickerDraft, endpoint: TimeRangePickerEndpoint): TemporalResult<TimePicker>
  select(draft: TimeRangePickerDraft, endpoint: TimeRangePickerEndpoint, part: TimeFieldFormatPart, choiceId: number): TemporalResult<TimeRangePickerUpdate>
}

export function createTimeRangePicker(options: TimePickerOptions = {}): TimeRangePicker {
  return unwrap(tryCreateTimeRangePicker(options))
}
export function tryCreateTimeRangePicker(options: TimePickerOptions = {}): TemporalResult<TimeRangePicker> {
  const base = tryCreateTimePicker(options)
  if (!base.ok) return base
  const { format } = base.value
  const capture = (value: TimeValue | undefined) => value && unwrap(tryCreateTimeValue(value.hour, value.minute, value.second, value.millisecond))
  const min = capture(options.min), max = capture(options.max)
  const within = (value: TimeValue | null | undefined): TimeValue | null =>
    value && (!min || compareTimeValues(value, min) >= 0) && (!max || compareTimeValues(value, max) <= 0) ? value : null
  // One endpoint model per side is reused while the opposite endpoint stays the same.
  const cached: Record<TimeRangePickerEndpoint, { other: number | null; picker: TimePicker } | undefined> = { start: undefined, end: undefined }
  const picker: TimeRangePicker = {
    format,
    draft(start = null, end = null) {
      const first = within(start), last = within(end)
      return Object.freeze({ start: first, end: first && last && compareTimeValues(first, last) > 0 ? null : last })
    },
    endpoint(draft, endpoint) {
      if (endpoint !== 'start' && endpoint !== 'end') return fail('transition-rejection', 'invalid-time-range-picker-endpoint', 'Time range picker endpoint must be start or end.')
      const admitted = picker.draft(draft.start, draft.end)
      const other = endpoint === 'start' ? admitted.end : admitted.start
      const key = other === null ? null : timeToMilliseconds(other)
      const hit = cached[endpoint]
      if (hit !== undefined && hit.other === key) return ok(hit.picker)
      const created = other === null ? base
        : tryCreateTimePicker(endpoint === 'start' ? { format, ...(min ? { min } : {}), max: other } : { format, min: other, ...(max ? { max } : {}) })
      if (created.ok) cached[endpoint] = { other: key, picker: created.value }
      return created
    },
    select(draft, endpoint, part, choiceId) {
      const admitted = picker.draft(draft.start, draft.end)
      const model = picker.endpoint(admitted, endpoint)
      if (!model.ok) return model
      const chosen = model.value.select(admitted[endpoint], part, choiceId)
      if (!chosen.ok) return chosen
      const next = Object.freeze({ ...admitted, [endpoint]: chosen.value })
      if (next.start === null || next.end === null) return ok(Object.freeze({ draft: next, value: null }))
      const range = tryCreateTimeRange(next.start, next.end)
      return range.ok ? ok(Object.freeze({ draft: next, value: range.value })) : range
    },
  }
  return ok(Object.freeze(picker))
}

function createChoiceColumns(format: TimeFieldFormat): readonly TimePickerColumnIdentity[] {
  const { starts, ends } = timeFieldFormatLayouts(format)![0]!
  return Object.freeze(format.order.map((part, index) => {
    const count = part === 'dayPeriod' ? 2 : part === 'hour' ? format.dayPeriods === undefined ? 24 : 12 : part === 'millisecond' ? 1_000 : 60
    const choices: Choice[] = []
    for (let id = 0; id < count; id++) {
      let label: string
      if (part === 'dayPeriod') label = format.dayPeriods![id]!
      else {
        const value = createTimeValue(part === 'hour' ? id : 0, part === 'minute' ? id : 0,
          part === 'second' ? id : 0, part === 'millisecond' ? id : 0)
        // An hour of the afternoon is only made for a day of 24 hours, which has one layout.
        label = formatTimeFieldValue(value, format).slice(starts[index], ends[index])
      }
      choices.push(Object.freeze({ id, label }))
    }
    return Object.freeze({ part, choices: Object.freeze(choices) })
  }))
}
