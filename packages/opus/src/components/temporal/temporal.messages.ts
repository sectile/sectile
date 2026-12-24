/** A time picker column that shows a unit name. */
export type TimeColumnUnit = 'hour' | 'minute' | 'second' | 'millisecond'

export interface TemporalMessages {
  /** Name of a date field, and the date input of a date-time field. */
  readonly date: string
  readonly month: string
  readonly year: string
  /** Name of a time field, and the time input of a date-time field or calendar. */
  readonly time: string
  readonly dateTime: string
  readonly dateRange: string
  readonly monthRange: string
  readonly yearRange: string
  readonly dateTimeRange: string
  /** Start input of a time range field, and the button with the start time in a sheet. */
  readonly start: string
  /** End input of a time range field, and the button with the end time in a sheet. */
  readonly end: string
  readonly startDate: string
  readonly endDate: string
  readonly startMonth: string
  readonly endMonth: string
  readonly startYear: string
  readonly endYear: string
  readonly startTime: string
  readonly endTime: string
  readonly startDateTime: string
  readonly endDateTime: string
  /** Leads from the time in a sheet back to its calendar; follows the date, whose place the placeholders below take. */
  readonly chooseDate: string
  /** Placeholder of `DateFieldValue` without a date. */
  readonly datePlaceholder: string
  /** Placeholder of `DateRangeFieldValue` without a start date. */
  readonly startDatePlaceholder: string
  /** Placeholder of `DateRangeFieldValue` without an end date. */
  readonly endDatePlaceholder: string
  /** Picker trigger of a field, named after the field's label. */
  readonly openPicker: (label: string) => string
  /** Picker trigger used outside a field. */
  readonly openDatePicker: string
  readonly openDateRangePicker: string
  readonly openTimePicker: string
  readonly openTimeRangePicker: string
  /** Popup of a time range field. */
  readonly chooseTimeRange: string
  readonly previousWeek: string
  readonly nextWeek: string
  readonly previousMonth: string
  readonly nextMonth: string
  readonly previousYear: string
  readonly nextYear: string
  /** Moves the year list to the previous page of years. */
  readonly previousYears: string
  /** Moves the year list to the next page of years. */
  readonly nextYears: string
  readonly selectYear: string
  /** Opens the year and month view of a calendar; follows the shown year and month. */
  readonly chooseMonthYear: string
  /** Shown when no time can be chosen. */
  readonly noTimes: string
  /** Shown when a required date has no value. */
  readonly dateRequired: string
  /** Shown when a required time has no value. */
  readonly timeRequired: string
  /** Shown when a required date and time has no value. */
  readonly dateTimeRequired: string
  /** Shown when a range lacks its start or its end. */
  readonly rangeRequired: string
  /** Shown when a range ends before it starts. */
  readonly rangeReversed: string
  /** Shown when a typed text is not a date or a time; `format` is the pattern the field takes, if it has one. */
  readonly formatInvalid: (format?: string) => string
  /** Shown when a typed value is before `min` or after `max`; a field without one of them passes `undefined`. */
  readonly outOfRange: (min?: string, max?: string) => string
  /** Shown when a typed value lies within the bounds and cannot be chosen, such as a day the application excludes. */
  readonly unavailable: string
  /** Heading of a time picker column; `unit` is the unit name in the temporal display locale. */
  readonly timeColumn: (unit: string, column: TimeColumnUnit) => string
  /** Heading of the day period column; `periods` are its choices in the temporal display locale. */
  readonly dayPeriodColumn: (periods: string) => string
}

export const temporalMessages: TemporalMessages = {
  date: 'Date',
  month: 'Month',
  year: 'Year',
  time: 'Time',
  dateTime: 'Date and time',
  dateRange: 'Date range',
  monthRange: 'Month range',
  yearRange: 'Year range',
  dateTimeRange: 'Date and time range',
  start: 'Start',
  end: 'End',
  startDate: 'Start date',
  endDate: 'End date',
  startMonth: 'Start month',
  endMonth: 'End month',
  startYear: 'Start year',
  endYear: 'End year',
  startTime: 'Start time',
  endTime: 'End time',
  startDateTime: 'Start date and time',
  endDateTime: 'End date and time',
  chooseDate: 'Choose date',
  datePlaceholder: 'Select date',
  startDatePlaceholder: 'Start date',
  endDatePlaceholder: 'End date',
  openPicker: label => `${label} picker`,
  openDatePicker: 'Open date picker',
  openDateRangePicker: 'Open date range picker',
  openTimePicker: 'Open time picker',
  openTimeRangePicker: 'Open time range picker',
  chooseTimeRange: 'Choose a time range',
  previousWeek: 'Previous week',
  nextWeek: 'Next week',
  previousMonth: 'Previous month',
  nextMonth: 'Next month',
  previousYear: 'Previous year',
  nextYear: 'Next year',
  previousYears: 'Previous years',
  nextYears: 'Next years',
  selectYear: 'Select year',
  chooseMonthYear: 'Choose year and month',
  noTimes: 'No available times.',
  dateRequired: 'Choose a date.',
  timeRequired: 'Choose a time.',
  dateTimeRequired: 'Choose a date and a time.',
  rangeRequired: 'Choose both the start and the end.',
  rangeReversed: 'The end must not be before the start.',
  formatInvalid: format => format ? `Enter a valid value as ${format}.` : 'Enter a valid value.',
  outOfRange: (min, max) => min && max ? `Choose a value from ${min} to ${max}.`
    : min ? `Choose ${min} or later.` : max ? `Choose ${max} or earlier.` : 'This value is outside the allowed range.',
  unavailable: 'This value is not available.',
  timeColumn: unit => unit,
  dayPeriodColumn: periods => periods,
}

export const temporalMessagesKo: TemporalMessages = {
  date: '날짜',
  month: '월',
  year: '연도',
  time: '시간',
  dateTime: '일시',
  dateRange: '기간',
  monthRange: '월 범위',
  yearRange: '연도 범위',
  dateTimeRange: '날짜와 시간 범위',
  start: '시작',
  end: '종료',
  startDate: '시작 날짜',
  endDate: '종료 날짜',
  startMonth: '시작 월',
  endMonth: '종료 월',
  startYear: '시작 연도',
  endYear: '종료 연도',
  startTime: '시작 시간',
  endTime: '종료 시간',
  startDateTime: '시작 일시',
  endDateTime: '종료 일시',
  chooseDate: '날짜 선택',
  datePlaceholder: '날짜 선택',
  startDatePlaceholder: '시작일',
  endDatePlaceholder: '종료일',
  openPicker: label => `${label} 선택 창 열기`,
  openDatePicker: '날짜 선택 열기',
  openDateRangePicker: '날짜 범위 선택 열기',
  openTimePicker: '시간 선택 열기',
  openTimeRangePicker: '시간 범위 선택 열기',
  chooseTimeRange: '시간 범위 선택',
  previousWeek: '이전 주',
  nextWeek: '다음 주',
  previousMonth: '이전 달',
  nextMonth: '다음 달',
  previousYear: '이전 연도',
  nextYear: '다음 연도',
  previousYears: '이전 연도 목록',
  nextYears: '다음 연도 목록',
  selectYear: '연도 선택',
  chooseMonthYear: '연도와 월 선택',
  noTimes: '선택할 수 있는 시간이 없습니다.',
  dateRequired: '날짜를 선택하세요.',
  timeRequired: '시간을 선택하세요.',
  dateTimeRequired: '날짜와 시간을 선택하세요.',
  rangeRequired: '시작과 종료를 모두 선택하세요.',
  rangeReversed: '종료가 시작보다 빠를 수 없습니다.',
  formatInvalid: format => format ? `올바른 값을 ${format} 형식으로 입력하세요.` : '올바른 값을 입력하세요.',
  outOfRange: (min, max) => min && max ? `${min}부터 ${max}까지 입력할 수 있습니다.`
    : min ? `${min} 이후로 입력하세요.` : max ? `${max} 이전으로 입력하세요.` : '허용된 범위를 벗어났습니다.',
  unavailable: '선택할 수 없는 값입니다.',
  timeColumn: (_unit, column) => ({ hour: '시', minute: '분', second: '초', millisecond: '밀리초' })[column],
  dayPeriodColumn: () => '구분',
}
