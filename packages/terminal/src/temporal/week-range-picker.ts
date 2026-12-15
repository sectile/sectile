import { createDateRangePicker, tryCreateDateRangePicker, type DateRangePickerConnection, type DateRangePickerControlledValues, type DateRangePickerOptions } from './date-range-picker.js'
import type { FacadeConnection } from '@sectile/core/adapter-runtime'
import type { TerminalTemporalResult } from './internal/temporal.result.js'
import type { WeekRangePickerEvent } from '@sectile/temporal/week-range-picker'

export type WeekRangePickerConnection = Omit<DateRangePickerConnection, 'handleEvent'> & { handleEvent(event: WeekRangePickerEvent): boolean }
export type WeekRangePickerControlledValues = DateRangePickerControlledValues
export type WeekRangePickerOptions = DateRangePickerOptions
export type { WeekRangePickerValue } from '@sectile/temporal/week-range-picker'

export function createWeekRangePicker(options: WeekRangePickerOptions = {}): FacadeConnection<WeekRangePickerConnection> { return createDateRangePicker({ ...options, valueGranularity: 'week' } as WeekRangePickerOptions) }
export function tryCreateWeekRangePicker(options: WeekRangePickerOptions = {}): TerminalTemporalResult<FacadeConnection<WeekRangePickerConnection>> { return tryCreateDateRangePicker({ ...options, valueGranularity: 'week' } as WeekRangePickerOptions) }
