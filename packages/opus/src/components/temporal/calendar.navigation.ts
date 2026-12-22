import { createCalendarPeriodPolicies, findCalendarPeriodTarget, isCalendarValueAvailable, type CalendarPolicies, type CalendarViewMode } from '@sectile/temporal/calendar'
import { addDateMonths, addDateYears, compareDateValues, tryCreateDateValue, type DateFieldGranularity, type DateValue } from '@sectile/temporal/date-field'

type CalendarNavigationState = {
  disabled: boolean
  highlightedValue: DateValue
  view: Pick<DateValue, 'year' | 'month'>
  viewMode: CalendarViewMode
  years: readonly (readonly Pick<DateValue, 'year'>[])[]
}

export function calendarNavigationTarget(
  state: CalendarNavigationState, granularity: DateFieldGranularity, direction: -1 | 1, policies: CalendarPolicies = {},
) {
  if (state.disabled) return
  const { years, view, viewMode, highlightedValue } = state
  if (granularity === 'day') {
    const target = findCalendarPeriodTarget({ highlighted: highlightedValue, view }, viewMode, direction, policies)
    if (target.ok) return target.value ?? undefined
    return
  }

  let candidate
  if (granularity === 'year') {
    const edge = direction < 0 ? years[0]?.[0] : years.at(-1)?.at(-1)
    if (edge) candidate = tryCreateDateValue(edge.year + direction, 1, 1)
  } else {
    candidate = tryCreateDateValue(view.year + direction, direction < 0 ? 12 : 1, 1)
  }
  const step = granularity === 'year' ? addDateYears : addDateMonths
  const limit = policies.maxScan ?? 366
  if (!Number.isSafeInteger(limit) || limit < 1) return
  // A period that a bound cuts is still offered whole, so its first day counts as inside the bounds.
  const periodPolicies = createCalendarPeriodPolicies(policies, { unit: granularity })
  const bound = direction < 0 ? periodPolicies.min : periodPolicies.max
  for (let scanned = 0; candidate?.ok && scanned < limit; scanned++) {
    const date = candidate.value
    if (bound && compareDateValues(date, bound) === direction) return
    if (isCalendarValueAvailable(date, periodPolicies)) return date
    candidate = step(date, direction)
  }
  return undefined
}
