import { createDateTimePicker } from '@sectile/dom/temporal/date-time-picker';
import { formatDateValue, getDateFieldPlaceholder } from '@sectile/dom/temporal/date-field';
import { formatDateTimeValue, getDateTimeFieldPlaceholder, type DateTimeValue } from '@sectile/dom/temporal/date-time-field';
import { formatTimeValue, getTimeFieldPlaceholder } from '@sectile/dom/temporal/time-field';
import { formatDateFieldValue } from '@sectile/temporal/date-field';
import { formatTimeFieldValue } from '@sectile/temporal/time-field';
import { formatDateTimeFieldValue } from '@sectile/temporal/date-time-field';
import { createDateTimePickerState, type DateTimePickerPolicies } from '@sectile/temporal/date-time-picker';
import { definePickerFamilyCapability } from '../temporal.capability.js';
import { admitTimePresentation, defaultDateTimeFormat } from '../internal/time-presentation.js';

export const dateTimePickerCapability = definePickerFamilyCapability({
  kind: 'date-time' as const,
  connect: (options) => createDateTimePicker(options as never),
  presentation: (formatter, _date, explicit) => {
    const precision = explicit?.precision ?? 'millisecond';
    const combined = explicit?.format ?? formatter.dateTimeFieldFormat(precision, false);
    const format = combined ?? formatter.dateTimeFieldFormat(precision) ?? (explicit?.precision === undefined ? undefined : defaultDateTimeFormat(precision));
    const dateFormat = combined?.date ?? formatter.dateFieldFormat(false) ?? format?.date;
    const timeFormat = combined?.time ?? formatter.timeFieldFormat(precision, false) ?? format?.time;
    return { timeFormat, ...(timeFormat === undefined ? {} : { admitTimes: times => admitTimePresentation(timeFormat, times) }),
      options: { format, dateFormat, timeFormat }, attributes: {
      'date-time-input': { placeholder: getDateTimeFieldPlaceholder(format), inputmode: 'text' },
      'date-input': { placeholder: getDateFieldPlaceholder(dateFormat), inputmode: 'numeric' },
      'time-input': { placeholder: getTimeFieldPlaceholder(timeFormat), inputmode: timeFormat?.dayPeriods === undefined ? 'numeric' : 'text' },
    }, formatInput: (part, value) => {
      const dateTime = value as DateTimeValue;
      return part === 'time-input' ? timeFormat === undefined ? undefined : formatTimeFieldValue(dateTime.time, timeFormat)
        : part === 'date-input' ? dateFormat === undefined ? undefined : formatDateFieldValue(dateTime.date, dateFormat)
          : format === undefined ? undefined : formatDateTimeFieldValue(dateTime, format);
    } };
  },
  initialInputValues: (referenceDate, policies, presentation) => {
    const time = (policies as DateTimePickerPolicies | undefined)?.defaultTime;
    const state = createDateTimePickerState({ referenceDate, ...(time === undefined ? {} : { time }) });
    return Object.freeze({ 'time-input': formatTimeFieldValue(state.time, presentation?.timeFormat) });
  },
  formatInput: (_granularity, part, value) => {
    const dateTime = value as DateTimeValue;
    return part === 'time-input'
      ? formatTimeValue(dateTime.time)
      : part === 'date-input'
        ? formatDateValue(dateTime.date)
        : formatDateTimeValue(dateTime);
  },
});
