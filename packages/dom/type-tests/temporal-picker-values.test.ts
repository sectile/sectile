import type { MonthPickerStateInput, MonthPickerValue } from '@sectile/temporal/month-picker'
import type { YearPickerStateInput, YearPickerValue } from '@sectile/temporal/year-picker'
import type { MonthPickerOptions } from '@sectile/dom/temporal/month-picker'
import type { YearPickerOptions } from '@sectile/dom/temporal/year-picker'

const month: MonthPickerValue = { year: 2026, month: 9, day: 1 }
const monthState: MonthPickerStateInput = { value: month }
const monthHost: Pick<MonthPickerOptions, 'value'> = { value: month }

const year: YearPickerValue = { year: 2026, month: 1, day: 1 }
const yearState: YearPickerStateInput = { value: year }
const yearHost: Pick<YearPickerOptions, 'value'> = { value: year }

void monthState
void monthHost
void yearState
void yearHost

// Every period subpath accepts its own public cell value through its factory result.
import { createMonthPicker, type MonthPickerCellValue } from '@sectile/dom/temporal/month-picker'
import { createYearPicker, type YearPickerCellValue } from '@sectile/dom/temporal/year-picker'
import { createMonthRangePicker, type MonthRangePickerOptions } from '@sectile/dom/temporal/month-range-picker'
import { createYearRangePicker, type YearRangePickerOptions } from '@sectile/dom/temporal/year-range-picker'

declare const element: HTMLElement
declare const monthOptions: MonthPickerOptions
declare const yearOptions: YearPickerOptions
declare const monthRangeOptions: MonthRangePickerOptions
declare const yearRangeOptions: YearRangePickerOptions
const monthCell: MonthPickerCellValue = { year: 2026, month: 9 }
const yearCell: YearPickerCellValue = { year: 2026 }
createMonthPicker(monthOptions).setCellAttributes(element, monthCell)
createYearPicker(yearOptions).setCellAttributes(element, yearCell)
createMonthRangePicker(monthRangeOptions).setCellAttributes(element, monthCell)
createYearRangePicker(yearRangeOptions).setCellAttributes(element, yearCell)
createYearPicker(yearOptions).handleEvent({ type: 'select-year', value: yearCell })
createYearRangePicker(yearRangeOptions).handleEvent({ type: 'select-year', value: yearCell })
createMonthPicker(monthOptions).handleEvent({ type: 'navigate-period', unit: 'month', direction: 'next' })
createYearPicker(yearOptions).handleEvent({ type: 'navigate-period', unit: 'year', direction: 'next' })
createMonthRangePicker(monthRangeOptions).handleEvent({ type: 'navigate-period', unit: 'month', direction: 'next' })
createYearRangePicker(yearRangeOptions).handleEvent({ type: 'navigate-period', unit: 'year', direction: 'next' })

// Every popup of a picker is a layer that a renderer can retire and bring back.
declare const datePickerLifetime: import('@sectile/dom/temporal/date-picker').DatePickerConnection
declare const monthPickerLifetime: import('@sectile/dom/temporal/month-picker').MonthPickerConnection
declare const yearPickerLifetime: import('@sectile/dom/temporal/year-picker').YearPickerConnection
declare const dateRangeLifetime: import('@sectile/dom/temporal/date-range-picker').DateRangePickerConnection
declare const monthRangeLifetime: import('@sectile/dom/temporal/month-range-picker').MonthRangePickerConnection
declare const yearRangeLifetime: import('@sectile/dom/temporal/year-range-picker').YearRangePickerConnection
declare const dateTimeLifetime: import('@sectile/dom/temporal/date-time-picker').DateTimePickerConnection
declare const dateTimeRangeLifetime: import('@sectile/dom/temporal/date-time-range-picker').DateTimeRangePickerConnection
for (const picker of [datePickerLifetime, monthPickerLifetime, yearPickerLifetime, dateRangeLifetime, monthRangeLifetime, yearRangeLifetime, dateTimeLifetime, dateTimeRangeLifetime]) {
  const active: boolean = picker.getActive(), order: number | null = picker.getLayerOrder()
  picker.suspend(); picker.resume(); picker.syncLayerParent(null); picker.subscribeLayerPresentation(() => {})
  void [active, order]
}

// A controller made apart is connected to a popup, to the grid of a page and to the inputs of its fields.
import { connectCalendar, createCalendarController, getCalendarCellAttributes, getCalendarGridAttributes } from '@sectile/dom/temporal/calendar'
import { connectDateField } from '@sectile/dom/temporal/date-field'
import { connectTimeField } from '@sectile/dom/temporal/time-field'
import { connectDateTimePicker, createDateTimePickerController, type DateTimePickerController } from '@sectile/dom/temporal/date-time-picker'
import { connectDateTimeRangePickerDisplay, type DateTimeRangePickerController } from '@sectile/dom/temporal/date-time-range-picker'
import { connectMonthPicker, createMonthCalendarController, createMonthPickerController } from '@sectile/dom/temporal/month-picker'

declare const input: HTMLInputElement
declare const dateTime: DateTimePickerController
declare const dateTimeRange: DateTimeRangePickerController
const popup = { root: element, trigger: element, grid: element }
const created = createDateTimePickerController({ policies: { time: { required: true } }, label: 'Delivery' })
if (created.ok) {
  const connection = connectDateTimePicker({ ...popup, controller: created.value })
  connection.configure({ readOnly: true }, { value: null })
  connection.handleEvent({ type: 'select-date', value: month }, { event: undefined, inputMethod: 'pointer', reason: undefined, trigger: element })
  // @ts-expect-error A picker of days and times picks the day with an event of its own.
  connection.handleEvent({ type: 'select', value: month })
}
connectDateField({ controller: dateTime.fields.date, input }).handleEvent('commit')
connectTimeField({ controller: dateTime.fields.time, input, readOnly: true })
// @ts-expect-error The time of a picker is no date.
connectDateField({ controller: dateTime.fields.time, input })
connectDateTimeRangePickerDisplay({ controller: dateTimeRange, endpoint: 'start', input }).disconnect()
// @ts-expect-error A popup needs the element that opens it.
connectDateTimePicker({ root: element, grid: element, controller: dateTime })

const days = createCalendarController({ required: true }), months = createMonthCalendarController({}), monthPicker = createMonthPickerController({})
if (days.ok) {
  connectCalendar({ controller: days.value, grid: element }).handleEvent('next-month')
  const attributes: Readonly<Record<string, string | number | undefined>> = { ...getCalendarGridAttributes(days.value), ...getCalendarCellAttributes(days.value, month) }
  void attributes
  // @ts-expect-error A calendar of a page has no popup.
  connectMonthPicker({ ...popup, controller: days.value })
}
if (months.ok) connectCalendar({ controller: months.value, grid: element }).setCellAttributes(element, monthCell)
if (monthPicker.ok) connectMonthPicker({ ...popup, controller: monthPicker.value }).setCellAttributes(element, monthCell)
