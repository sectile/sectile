import type { DateValue } from '@sectile/temporal/date-field'
import type { DatePickerCellSlotProps, DatePickerMonthCellSlotProps, DatePickerRootSlotProps } from '@sectile/vue/temporal/date-picker'
import type { YearPickerCellSlotProps } from '@sectile/vue/temporal/year-picker'

type CellText = {
  /** The text the cell shows without the slot, in the locale and formats of the temporal provider. */
  readonly text: string
}

export type CalendarDaySlotProps = DatePickerCellSlotProps & CellText
export type CalendarMonthSlotProps = DatePickerMonthCellSlotProps & CellText
export type CalendarYearSlotProps = YearPickerCellSlotProps & CellText

export type CalendarWeekdaySlotProps = CellText & {
  /** ISO weekday, from 1 for Monday through 7 for Sunday. */
  readonly weekday: number
}

export type CalendarFooterSlotProps = Pick<DatePickerRootSlotProps, 'highlightedValue' | 'view' | 'viewMode' | 'disabled' | 'readonly'> & {
  /** Shows the period of a date without selecting it. A date outside `min` and `max` moves to the nearest bound. */
  readonly navigate: (date: DateValue) => void
}

/** Cells are buttons, so the content of a cell slot is presentational: it holds no control of its own. */
export type CalendarSlots = {
  readonly day?: (props: CalendarDaySlotProps) => unknown
  readonly month?: (props: CalendarMonthSlotProps) => unknown
  readonly year?: (props: CalendarYearSlotProps) => unknown
  readonly weekday?: (props: CalendarWeekdaySlotProps) => unknown
  readonly footer?: (props: CalendarFooterSlotProps) => unknown
}

export type CalendarCellDescription = (value: DateValue) => string | undefined

export interface CalendarCellProps {
  /**
   * Text added to the accessible name of a cell the calendar selects, such as the price a slot draws in it.
   * A month and a year are named by their first day.
   */
  cellDescription?: CalendarCellDescription | undefined
}
