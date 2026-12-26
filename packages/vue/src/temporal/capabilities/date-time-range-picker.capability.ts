import { getDateTimeFieldPlaceholder } from '@sectile/dom/temporal/date-time-field'
import {
  connectDateTimeRangePicker, connectDateTimeRangePickerDisplay, createDateTimeRangePickerController, type DateTimeRangePickerController,
} from '@sectile/dom/temporal/date-time-range-picker'
import { connectTimeField, getTimeFieldInputAttributes, type TimeFieldController } from '@sectile/dom/temporal/time-field'
import { formatDateTimeFieldValue, type DateTimeFieldFormat } from '@sectile/temporal/date-time-field'
import { dateTimeCalendarPolicies } from '@sectile/temporal/date-time-picker'
import { dateTimeRangePickerTimeInterval, type DateTimeRangePickerState } from '@sectile/temporal/date-time-range-picker'
import { definePickerFamilyCapability, type PickerField } from '../temporal.capability.js'
import { useDateTimePickerStyle } from '../internal/editing-format.js'
import { typedDate, typedField } from '../internal/picker-inputs.js'

export const dateTimeRangePickerCapability = /* @__PURE__ */ definePickerFamilyCapability({
  kind: 'date-time-range' as const, create: createDateTimeRangePickerController, connect: connectDateTimeRangePicker,
  fields: (controller) => {
    const { fields } = controller
    return {
      'start-date-time-input': shownDateTime(controller, 'start'), 'end-date-time-input': shownDateTime(controller, 'end'),
      'start-date-input': typedDate(() => fields.startDate), 'end-date-input': typedDate(() => fields.endDate),
      'start-time-input': typedTime(() => fields.startTime), 'end-time-input': typedTime(() => fields.endTime),
    }
  },
  useStyle: (props) => useDateTimePickerStyle(props as { readonly format?: DateTimeFieldFormat | undefined }, true),
  calendarPolicies: dateTimeCalendarPolicies,
  times: {
    interval: (state, policies, endpoint = 'start') => dateTimeRangePickerTimeInterval(state as DateTimeRangePickerState, endpoint, policies),
    choose: (value, endpoint = 'start') => ({ type: `set-${endpoint}-time`, value }),
  },
})

const typedTime = (field: () => TimeFieldController): () => PickerField => typedField(field, connectTimeField, getTimeFieldInputAttributes)

/** Shows both parts of an end together. A person only reads them there. */
function shownDateTime(controller: DateTimeRangePickerController, endpoint: 'start' | 'end'): () => PickerField {
  const write = (format?: DateTimeFieldFormat): string => {
    const { value } = controller.getSnapshot().state
    return value === null ? '' : formatDateTimeFieldValue(value[endpoint], format)
  }
  return () => ({
    editable: false,
    text: () => write(controller.configuration.format),
    getSubmittedText: () => write(),
    getAttributes: () => {
      const { format } = controller.configuration
      return format === undefined ? {} : { inputmode: 'text', placeholder: getDateTimeFieldPlaceholder(format) }
    },
    connect: ({ input }) => {
      const { disconnect } = connectDateTimeRangePickerDisplay({ controller, endpoint, input })
      return { disconnect, focusCurrent: () => { input.focus() } }
    },
  })
}
