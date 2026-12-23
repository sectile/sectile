import { applyWeekPickerEvent, createWeekPickerState, createWeekPickerValue, type WeekPickerPolicies, type WeekPickerState, type WeekPickerValue } from '@sectile/temporal/week-picker'
import { applyWeekRangePickerEvent, createWeekRangePickerState, type WeekRangePickerState } from '@sectile/temporal/week-range-picker'
import { createDateValue, type DateValue } from '@sectile/temporal/date-field'
const value: WeekPickerValue = createWeekPickerValue(createDateValue(2026, 12, 24), 7)
const date: DateValue = value; void date
const policies: WeekPickerPolicies = { weekStartsOn: 7, min: createDateValue(2026, 1, 1) }
const state: WeekPickerState = createWeekPickerState({ value, weekStartsOn: 7 })
const update = applyWeekPickerEvent(state, { type: 'select', value }, policies)
if (update.ok) { const next: WeekPickerState = update.value.state; void next }
const range: WeekRangePickerState = createWeekRangePickerState({ weekStartsOn: 1 })
applyWeekRangePickerEvent(range, 'select-highlighted', { weekStartsOn: 1 })
// @ts-expect-error Weekdays are ISO numbers from 1 to 7.
createWeekPickerValue(createDateValue(2026, 12, 24), 0)
// @ts-expect-error A week is a portable DateValue, not an ISO week string.
createWeekPickerState({ value: '2026-W52' })
