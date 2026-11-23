export const datePolicyProps = { min: true, max: true, unavailable: true } as const;
export const calendarPolicyProps = { ...datePolicyProps, weekStartsOn: true, maxScan: true } as const;

export const timePolicyProps = {
  min: true, max: true,
  hourStep: "step.hour", minuteStep: "step.minute", secondStep: "step.second", millisecondStep: "step.millisecond",
} as const;

export const dateTimeFieldPolicyProps = {
  ...timePolicyProps, unavailable: true, yearStep: "step.year", monthStep: "step.month", dayStep: "step.day",
} as const;

const dateTimePickerDateProps = {
  ...datePolicyProps, minDate: "date.min", maxDate: "date.max", dateUnavailable: "date.unavailable",
  weekStartsOn: "date.weekStartsOn", maxScan: "date.maxScan",
} as const;

export const dateTimePickerPolicyProps = {
  ...dateTimePickerDateProps, defaultTime: true,
  minTime: "time.min", maxTime: "time.max",
  hourStep: "time.step.hour", minuteStep: "time.step.minute", secondStep: "time.step.second", millisecondStep: "time.step.millisecond",
} as const;

export const dateTimeRangePickerPolicyProps = {
  ...dateTimePickerDateProps,
  minStartTime: "startTime.min", maxStartTime: "startTime.max",
  startHourStep: "startTime.step.hour", startMinuteStep: "startTime.step.minute",
  startSecondStep: "startTime.step.second", startMillisecondStep: "startTime.step.millisecond",
  minEndTime: "endTime.min", maxEndTime: "endTime.max",
  endHourStep: "endTime.step.hour", endMinuteStep: "endTime.step.minute",
  endSecondStep: "endTime.step.second", endMillisecondStep: "endTime.step.millisecond",
} as const;
