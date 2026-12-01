import { isCalendarValueAvailable, tryCreateCalendarWeek, type CalendarPolicies, type CalendarViewMode } from "@sectile/temporal/calendar";
import { addDateDays, addDateMonths, addDateYears, compareDateValues, daysInMonth, tryCreateDateValue, type DateFieldGranularity, type DateValue } from "@sectile/temporal/date-field";

type CalendarNavigationState = {
  disabled: boolean;
  highlightedValue: DateValue;
  view: Pick<DateValue, "year" | "month">;
  viewMode: CalendarViewMode;
  years: readonly (readonly Pick<DateValue, "year">[])[];
};

export function calendarNavigationTarget(
  state: CalendarNavigationState, granularity: DateFieldGranularity, direction: -1 | 1, policies: CalendarPolicies = {},
) {
  if (state.disabled) return;
  const { years, view, viewMode, highlightedValue } = state;
  let candidate;
  if (granularity === "year") {
    const edge = direction < 0 ? years[0]?.[0] : years.at(-1)?.at(-1);
    if (edge) candidate = tryCreateDateValue(edge.year + direction, 1, 1);
  } else if (viewMode === "year" || granularity === "month") {
    const year = view.year + direction;
    const month = direction < 0 ? 12 : 1;
    candidate = tryCreateDateValue(year, month, direction < 0 && granularity === "day" ? 31 : 1);
  } else if (viewMode === "week") {
    const week = tryCreateCalendarWeek(highlightedValue, policies.weekStartsOn);
    if (!week.ok) return;
    const edge = direction < 0 ? week.value[0] : week.value.at(-1);
    if (edge && !("outsideSupportedRange" in edge)) candidate = addDateDays(edge, direction);
  } else {
    const edge = { ...view, day: direction < 0 ? 1 : daysInMonth(view.year, view.month) };
    candidate = addDateDays(edge, direction);
  }
  const step = granularity === "year" ? addDateYears : granularity === "month" ? addDateMonths : addDateDays;
  const limit = policies.maxScan ?? 366;
  if (!Number.isSafeInteger(limit) || limit < 1) return;
  const bound = direction < 0 ? policies.min : policies.max;
  for (let scanned = 0; candidate?.ok && scanned < limit; scanned++) {
    const date = candidate.value;
    if (bound && compareDateValues(date, bound) === direction) return;
    if (isCalendarValueAvailable(date, policies)) return date;
    candidate = step(date, direction);
  }
}
