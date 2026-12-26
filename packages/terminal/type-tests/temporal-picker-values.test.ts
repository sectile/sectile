import type { MonthPickerValue } from '@sectile/temporal/month-picker'
import type { YearPickerValue } from '@sectile/temporal/year-picker'
import { createCalendar, toCalendarKey, type CalendarCell, type CalendarKey } from '@sectile/terminal/calendar'
import { createDateField } from '@sectile/terminal/date-field'
import { createDateTimeRangePicker } from '@sectile/terminal/date-time-range-picker'
import type { MonthPickerOptions } from '@sectile/terminal/month-picker'
import { createMonthPicker } from '@sectile/terminal/month-picker'
import { createMonthRangePicker } from '@sectile/terminal/month-range-picker'
import { createRangeCalendar } from '@sectile/terminal/range-calendar'
import type { YearPickerOptions } from '@sectile/terminal/year-picker'
import { createYearPicker } from '@sectile/terminal/year-picker'
import { createYearRangePicker } from '@sectile/terminal/year-range-picker'

const month: MonthPickerValue = { year: 2026, month: 9, day: 1 }
const monthHost: Pick<MonthPickerOptions, 'value'> = { value: month }
const year: YearPickerValue = { year: 2026, month: 1, day: 1 }
const yearHost: Pick<YearPickerOptions, 'value'> = { value: year }

void monthHost
void yearHost

const key: CalendarKey | 'close' | null = toCalendarKey({ key: 'right' })
void key
createMonthPicker().handleEvent({ type: 'select-month', value: { year: 2026, month: 9 } })
createMonthRangePicker().handleEvent({ type: 'navigate-period', unit: 'month', direction: 'next' })
createYearRangePicker().handleEvent({ type: 'navigate-period', unit: 'year', direction: 'next' })
createYearPicker().handleEvent({ type: 'select-year', value: { year: 2026 } })

const cell: CalendarCell = createCalendar().readCell(month, 'month')
void cell
createCalendar({ required: true }).configure({ required: false, policies: { weekStartsOn: 7 } })
createDateField({ value: month }).configure({ granularity: 'month', readOnly: true }, { value: month })
createDateTimeRangePicker().configure({ policies: { startTime: { step: { minute: 15 } } } })
// @ts-expect-error A calendar that is always shown has nothing to open.
createRangeCalendar({ defaultOpen: true })
// @ts-expect-error What the owner holds is no part of the configuration.
createDateField().configure({ value: month })
