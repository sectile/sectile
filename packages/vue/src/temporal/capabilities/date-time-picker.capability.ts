import { connectDateTimeField, getDateTimeFieldInputAttributes } from '@sectile/dom/temporal/date-time-field'
import { connectDateTimePicker, createDateTimePickerController } from '@sectile/dom/temporal/date-time-picker'
import { connectTimeField, getTimeFieldInputAttributes } from '@sectile/dom/temporal/time-field'
import type { DateTimeFieldFormat } from '@sectile/temporal/date-time-field'
import { dateTimeCalendarPolicies, dateTimePickerTimeInterval, type DateTimePickerState } from '@sectile/temporal/date-time-picker'
import { definePickerFamilyCapability } from '../temporal.capability.js'
import { useDateTimePickerStyle } from '../internal/editing-format.js'
import { typedDate, typedField } from '../internal/picker-inputs.js'

export const dateTimePickerCapability = /* @__PURE__ */ definePickerFamilyCapability({
  kind: 'date-time' as const, create: createDateTimePickerController, connect: connectDateTimePicker,
  fields: ({ fields }) => ({
    'date-time-input': typedField(() => fields.dateTime, connectDateTimeField, getDateTimeFieldInputAttributes),
    'date-input': typedDate(() => fields.date),
    'time-input': typedField(() => fields.time, connectTimeField, getTimeFieldInputAttributes),
  }),
  useStyle: (props) => useDateTimePickerStyle(props as { readonly format?: DateTimeFieldFormat | undefined }),
  calendarPolicies: dateTimeCalendarPolicies,
  times: {
    interval: (state, policies) => dateTimePickerTimeInterval(state as DateTimePickerState, policies),
    choose: (value) => ({ type: 'set-time', value }),
  },
})
