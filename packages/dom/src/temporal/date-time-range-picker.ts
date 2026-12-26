import type { FacadeConnection } from '@sectile/core/adapter-runtime'
import { unwrap } from '@sectile/core/result'
import { formatDateTimeFieldValue, type DateTimeFieldFormat } from '@sectile/temporal/date-time-field'
import {
  createDateTimeRangePickerController as createPortableDateTimeRangePickerController,
  type DateTimeRangePickerConfiguration as PortableDateTimeRangePickerConfiguration,
  type DateTimeRangePickerControlledValues,
  type DateTimeRangePickerController as PortableDateTimeRangePickerController,
  type DateTimeRangePickerControllerOptions as PortableDateTimeRangePickerControllerOptions,
  type DateTimeRangePickerEvent,
  type DateTimeRangePickerState,
} from '@sectile/temporal/date-time-range-picker'
import { setInteractionAttributes } from '../interaction/interaction.attributes.js'
import { SubmittedText } from '../text/submitted-text.js'
import { connectDateField, type DateFieldController } from './date-field.js'
import type { CalendarKeyInput, CalendarPageConfiguration } from './internal/calendar-grid.js'
import { withoutElements, type WholePickerOptions } from './internal/date-pickers.js'
import { dateInput, timeInput } from './internal/input-kinds.js'
import { createPagePicker, type PagePicker, type PickerPageOptions } from './internal/picker-controller.js'
import { connectWholePicker, lazyFields, toPageSegment, type PickerPart, type PickerSubmission } from './internal/picker-fields.js'
import { connectPickerPopup, type PickerConnection, type PickerConnectionOptions } from './internal/picker-popup.js'
import { createDOMTemporalFacadeConnection, type DOMTemporalResult } from './internal/temporal.result.js'
import { connectTimeField, type TimeFieldController } from './time-field.js'

export type {
  DateTimeRangePickerControlledValues,
  DateTimeRangePickerEvent,
  DateTimeRangePickerPolicies,
  DateTimeRangePickerState,
} from '@sectile/temporal/date-time-range-picker'
export type { LayerCloseReason, PopupEventCause, PopupInputMethod, PopupOpenChangeDetails, PopupOpenChangeRequestDetails, PopupOpenChangeRequestHandler } from '../overlay/open-change.js'

/** What an application can change while the picker is in use. What it leaves out takes its default. */
export interface DateTimeRangePickerConfiguration extends PortableDateTimeRangePickerConfiguration, CalendarPageConfiguration {}

export interface DateTimeRangePickerControllerOptions extends DateTimeRangePickerConfiguration, PickerPageOptions,
  Omit<PortableDateTimeRangePickerControllerOptions, keyof PortableDateTimeRangePickerConfiguration | keyof PickerPageOptions> {}

/** The text fields of the picker. A page connects the ones it has room for, each like a field of its own. */
export interface DateTimeRangePickerFields {
  readonly startDate: DateFieldController
  readonly startTime: TimeFieldController
  readonly endDate: DateFieldController
  readonly endTime: TimeFieldController
}

/** A picker of a range between two days with a time, before it has elements. */
export interface DateTimeRangePickerController
  extends PagePicker<PortableDateTimeRangePickerController<CalendarKeyInput>, DateTimeRangePickerConfiguration, DateTimeRangePickerFields> {}

export type DateTimeRangePickerConnectionOptions = PickerConnectionOptions<DateTimeRangePickerController>
export type DateTimeRangePickerOptions = WholePickerOptions<DateTimeRangePickerControllerOptions, {
  /** Shows the day and the time of an end together. A person only reads it. */
  readonly startDateTimeInput?: HTMLInputElement
  readonly endDateTimeInput?: HTMLInputElement
  readonly startDateInput?: HTMLInputElement
  readonly endDateInput?: HTMLInputElement
  readonly startTimeInput?: HTMLInputElement
  readonly endTimeInput?: HTMLInputElement
}>

export type DateTimeRangePickerValueChangeHandler = NonNullable<DateTimeRangePickerOptions['onValueChange']>
export type DateTimeRangePickerHighlightedValueChangeHandler = NonNullable<DateTimeRangePickerOptions['onHighlightedValueChange']>
export type DateTimeRangePickerOpenChangeHandler = NonNullable<DateTimeRangePickerOptions['onOpenChange']>
export type DateTimeRangePickerUpdateHandler = NonNullable<DateTimeRangePickerOptions['onUpdate']>

export type DateTimeRangePickerConnection =
  PickerConnection<DateTimeRangePickerState, DateTimeRangePickerEvent, DateTimeRangePickerConfiguration, DateTimeRangePickerControlledValues>

export function createDateTimeRangePickerController(options: DateTimeRangePickerControllerOptions): DOMTemporalResult<DateTimeRangePickerController> {
  return createPagePicker(options, createPortableDateTimeRangePickerController<CalendarKeyInput>, {
    multiselectable: true,
    fieldsOf: ({ fields, getSnapshot }) => {
      // The picker has the times ready for the range that a person will pick.
      const belongs = (): boolean => getSnapshot().state.value !== null
      return lazyFields<DateTimeRangePickerFields>({
        startDate: () => toPageSegment(dateInput, fields.startDate),
        startTime: () => toPageSegment(timeInput, fields.startTime, { belongs }),
        endDate: () => toPageSegment(dateInput, fields.endDate),
        endTime: () => toPageSegment(timeInput, fields.endTime, { belongs }),
      })
    },
  })
}

/** Connects a date-time range picker to the elements of its popup. Its text fields are connected like fields of their own. */
export function connectDateTimeRangePicker(options: DateTimeRangePickerConnectionOptions): DateTimeRangePickerConnection { return connectPickerPopup(options) }

export interface DateTimeRangePickerDisplayOptions {
  readonly controller: Pick<DateTimeRangePickerController, 'configuration' | 'follow' | 'getInteraction' | 'getSnapshot'>
  readonly endpoint: 'start' | 'end'
  readonly input: HTMLInputElement
}

/**
 * Shows the day and the time of an end in one input. A person only reads it, and changes them in the calendar and in the
 * fields. A form reads the end in ISO 8601.
 */
export function connectDateTimeRangePickerDisplay({ controller, endpoint, input }: DateTimeRangePickerDisplayOptions): PickerPart {
  const write = (format?: DateTimeFieldFormat): string => {
    const { value } = controller.getSnapshot().state
    return value === null ? '' : formatDateTimeFieldValue(value[endpoint], format)
  }
  const submitted = new SubmittedText(input, write)
  const refresh = (): void => {
    const text = write(input.type === 'hidden' ? undefined : controller.configuration.format)
    if (input.value !== text) input.value = text
    setInteractionAttributes(input, { ...controller.getInteraction(), readOnly: true }, true, true)
    submitted.connect()
  }
  const release = controller.follow(refresh)
  refresh()
  return { refresh, disconnect: () => { release(); submitted.disconnect() } }
}

/** Creates a date-time range picker together with the connections of its popup and of its inputs. */
export function createDateTimeRangePicker(options: DateTimeRangePickerOptions): FacadeConnection<DateTimeRangePickerConnection & PickerSubmission> {
  return unwrap(tryCreateDateTimeRangePicker(options))
}

export function tryCreateDateTimeRangePicker(
  options: DateTimeRangePickerOptions,
): DOMTemporalResult<FacadeConnection<DateTimeRangePickerConnection & PickerSubmission>> {
  return createDOMTemporalFacadeConnection(options, connectWhole)
}

function connectWhole(options: DateTimeRangePickerOptions): DOMTemporalResult<DateTimeRangePickerConnection & PickerSubmission> {
  const { startDateTimeInput, endDateTimeInput, startDateInput, endDateInput, startTimeInput, endTimeInput, message } = options
  const {
    startDateTimeInput: _start, endDateTimeInput: _end, startDateInput: _startDate, endDateInput: _endDate, startTimeInput: _startTime, endTimeInput: _endTime,
    ...rules
  } = withoutElements(options), created = createDateTimeRangePickerController(rules)
  if (!created.ok) return created
  const { value: controller } = created, { fields } = controller
  return { ok: true, value: connectWholePicker<DateTimeRangePickerEvent, DateTimeRangePickerController>({ ...options, controller }, {
    // The times join the days that their owner has accepted.
    inputs: [startDateInput, endDateInput, startTimeInput, endTimeInput],
    connect: [
      () => startDateTimeInput && connectDateTimeRangePickerDisplay({ controller, endpoint: 'start', input: startDateTimeInput }),
      () => endDateTimeInput && connectDateTimeRangePickerDisplay({ controller, endpoint: 'end', input: endDateTimeInput }),
      () => startDateInput && connectDateField({ controller: fields.startDate, input: startDateInput, readOnly: startDateInput.readOnly, message }),
      () => endDateInput && connectDateField({ controller: fields.endDate, input: endDateInput, readOnly: endDateInput.readOnly, message }),
      () => startTimeInput && connectTimeField({ controller: fields.startTime, input: startTimeInput, readOnly: startTimeInput.readOnly, message }),
      () => endTimeInput && connectTimeField({ controller: fields.endTime, input: endTimeInput, readOnly: endTimeInput.readOnly, message }),
    ],
  }) }
}
