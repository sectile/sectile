import { unwrap } from '@sectile/core/result';
import type { FacadeConnection } from '@sectile/core/adapter-runtime';
import {
  tryCreateDateRangePicker,
  type DateRangePickerConnection,
  type DateRangePickerOptions,
} from './date-range-picker.js';

export type {
  DateRangePickerConnection as RangeCalendarConnection,
  DateRangePickerControlledValues as RangeCalendarControlledValues,
  DateRangePickerOptions as RangeCalendarOptions,
} from './date-range-picker.js';

/** An always-presented range calendar: the date-range picker owner without a trigger, layer, position or dialog. */
export function createRangeCalendar(options: DateRangePickerOptions): FacadeConnection<DateRangePickerConnection> {
  return unwrap(tryCreateRangeCalendar(options));
}

export function tryCreateRangeCalendar(options: DateRangePickerOptions): ReturnType<typeof tryCreateDateRangePicker> {
  return tryCreateDateRangePicker({ ...options, inline: true } as DateRangePickerOptions);
}
