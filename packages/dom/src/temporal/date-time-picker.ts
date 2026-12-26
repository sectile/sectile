import type { FacadeConnection } from '@sectile/core/adapter-runtime'
import { unwrap } from '@sectile/core/result'
import {
  createDateTimePickerController as createPortableDateTimePickerController,
  type DateTimePickerConfiguration as PortableDateTimePickerConfiguration,
  type DateTimePickerControlledValues,
  type DateTimePickerController as PortableDateTimePickerController,
  type DateTimePickerControllerOptions as PortableDateTimePickerControllerOptions,
  type DateTimePickerEvent,
  type DateTimePickerState,
} from '@sectile/temporal/date-time-picker'
import { connectDateField, type DateFieldController } from './date-field.js'
import { connectDateTimeField, type DateTimeFieldController } from './date-time-field.js'
import type { CalendarKeyInput, CalendarPageConfiguration } from './internal/calendar-grid.js'
import { withoutElements, type WholePickerOptions } from './internal/date-pickers.js'
import { dateInput, dateTimeInput, timeInput } from './internal/input-kinds.js'
import { createPagePicker, type PagePicker, type PickerPageOptions } from './internal/picker-controller.js'
import { connectWholePicker, lazyFields, toPageSegment, type PickerSubmission } from './internal/picker-fields.js'
import { connectPickerPopup, type PickerConnection, type PickerConnectionOptions } from './internal/picker-popup.js'
import { createDOMTemporalFacadeConnection, type DOMTemporalResult } from './internal/temporal.result.js'
import { connectTimeField, type TimeFieldController } from './time-field.js'

export type { DateTimePickerControlledValues, DateTimePickerEvent, DateTimePickerPolicies, DateTimePickerState } from '@sectile/temporal/date-time-picker'
export type { LayerCloseReason, PopupEventCause, PopupInputMethod, PopupOpenChangeDetails, PopupOpenChangeRequestDetails, PopupOpenChangeRequestHandler } from '../overlay/open-change.js'

/** What an application can change while the picker is in use. What it leaves out takes its default. */
export interface DateTimePickerConfiguration extends PortableDateTimePickerConfiguration, CalendarPageConfiguration {}

export interface DateTimePickerControllerOptions extends DateTimePickerConfiguration, PickerPageOptions,
  Omit<PortableDateTimePickerControllerOptions, keyof PortableDateTimePickerConfiguration | keyof PickerPageOptions> {}

/** The text fields of the picker. A page connects the ones it has room for, each like a field of its own. */
export interface DateTimePickerFields {
  readonly dateTime: DateTimeFieldController
  readonly date: DateFieldController
  readonly time: TimeFieldController
}

/** A picker of a day with a time, before it has elements. */
export interface DateTimePickerController
  extends PagePicker<PortableDateTimePickerController<CalendarKeyInput>, DateTimePickerConfiguration, DateTimePickerFields> {}

export type DateTimePickerConnectionOptions = PickerConnectionOptions<DateTimePickerController>
export type DateTimePickerOptions = WholePickerOptions<DateTimePickerControllerOptions, {
  readonly dateTimeInput?: HTMLInputElement
  readonly dateInput?: HTMLInputElement
  readonly timeInput?: HTMLInputElement
}>

export type DateTimePickerValueChangeHandler = NonNullable<DateTimePickerOptions['onValueChange']>
export type DateTimePickerHighlightedValueChangeHandler = NonNullable<DateTimePickerOptions['onHighlightedValueChange']>
export type DateTimePickerOpenChangeHandler = NonNullable<DateTimePickerOptions['onOpenChange']>
export type DateTimePickerUpdateHandler = NonNullable<DateTimePickerOptions['onUpdate']>

export type DateTimePickerConnection =
  PickerConnection<DateTimePickerState, DateTimePickerEvent, DateTimePickerConfiguration, DateTimePickerControlledValues>

export function createDateTimePickerController(options: DateTimePickerControllerOptions): DOMTemporalResult<DateTimePickerController> {
  return createPagePicker(options, createPortableDateTimePickerController<CalendarKeyInput>, {
    multiselectable: false,
    fieldsOf: ({ fields, getSnapshot }, label) => lazyFields<DateTimePickerFields>({
      dateTime: () => toPageSegment(dateTimeInput, fields.dateTime, { label }),
      date: () => toPageSegment(dateInput, fields.date, { label }),
      // The picker has a time ready for the day that a person will pick.
      time: () => toPageSegment(timeInput, fields.time, { label, belongs: () => getSnapshot().state.value !== null }),
    }),
  })
}

/** Connects a date-time picker to the elements of its popup. Its text fields are connected like fields of their own. */
export function connectDateTimePicker(options: DateTimePickerConnectionOptions): DateTimePickerConnection { return connectPickerPopup(options) }

/** Creates a date-time picker together with the connections of its popup and of its inputs. */
export function createDateTimePicker(options: DateTimePickerOptions): FacadeConnection<DateTimePickerConnection & PickerSubmission> {
  return unwrap(tryCreateDateTimePicker(options))
}

export function tryCreateDateTimePicker(options: DateTimePickerOptions): DOMTemporalResult<FacadeConnection<DateTimePickerConnection & PickerSubmission>> {
  return createDOMTemporalFacadeConnection(options, connectWhole)
}

function connectWhole(options: DateTimePickerOptions): DOMTemporalResult<DateTimePickerConnection & PickerSubmission> {
  const { dateTimeInput: whole, dateInput: day, timeInput: moment, message } = options
  const { dateTimeInput: _whole, dateInput: _day, timeInput: _moment, ...rules } = withoutElements(options), created = createDateTimePickerController(rules)
  if (!created.ok) return created
  const { value: controller } = created, { fields } = controller
  return { ok: true, value: connectWholePicker<DateTimePickerEvent, DateTimePickerController>({ ...options, controller }, {
    // The time joins the day that its owner has accepted.
    inputs: [whole, day, moment],
    connect: [
      () => whole && connectDateTimeField({ controller: fields.dateTime, input: whole, readOnly: whole.readOnly, message }),
      () => day && connectDateField({ controller: fields.date, input: day, readOnly: day.readOnly, message }),
      () => moment && connectTimeField({ controller: fields.time, input: moment, readOnly: moment.readOnly, message }),
    ],
  }) }
}
