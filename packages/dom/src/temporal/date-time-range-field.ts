import type { FacadeConnection } from '@sectile/core/adapter-runtime'
import { unwrap } from '@sectile/core/result'
import type { RevisionSnapshot } from '@sectile/core/revision'
import type { TemporalErrorCode } from '@sectile/temporal'
import {
  createDateTimeRangeFieldController as createPortableDateTimeRangeFieldController,
  type DateTimeRangeFieldCommand,
  type DateTimeRangeFieldConfiguration as PortableDateTimeRangeFieldConfiguration,
  type DateTimeRangeFieldController as PortableDateTimeRangeFieldController,
  type DateTimeRangeFieldControllerOptions as PortableDateTimeRangeFieldControllerOptions,
  type DateTimeRangeFieldControlledValues,
  type DateTimeRangeFieldEndpoint,
  type DateTimeRangeFieldEvent,
  type DateTimeRangeFieldState,
  type DateTimeValue,
} from '@sectile/temporal/date-time-range-field'
import type { KeyboardInput } from '../interaction/keyboard.js'
import type { PageConfigured } from '../internal/page-configuration.js'
import { dateTimeInput } from './internal/input-kinds.js'
import {
  createPageRangeField,
  DOMRangeField,
  getRangeInputAttributes,
  type RangeFieldPageConfiguration,
  type RangeFieldPageOptions,
  type RangeInputConnection,
  type RangeInputOptions,
} from './internal/range-field.js'
import { createDOMTemporalFacadeConnection, type DOMTemporalResult } from './internal/temporal.result.js'

export { tryCreateDateTimeRangeFieldState } from '@sectile/temporal/date-time-range-field'
export type {
  DateTimeRange,
  DateTimeRangeFieldControlledValues,
  DateTimeRangeFieldPolicies,
  DateTimeRangeFieldState,
  DateTimeValue,
} from '@sectile/temporal/date-time-range-field'

/** What an application can change while the field is in use. What it leaves out takes its default. */
export interface DateTimeRangeFieldConfiguration extends PortableDateTimeRangeFieldConfiguration, RangeFieldPageConfiguration {}

export interface DateTimeRangeFieldControllerOptions
  extends DateTimeRangeFieldConfiguration, Omit<PortableDateTimeRangeFieldControllerOptions, keyof PortableDateTimeRangeFieldConfiguration> {}

export interface DateTimeRangeFieldController
  extends Omit<PortableDateTimeRangeFieldController<KeyboardInput, DateTimeRangeFieldCommand>, 'configure'>,
  PageConfigured<DateTimeRangeFieldConfiguration, DateTimeRangeFieldControlledValues, RevisionSnapshot<DateTimeRangeFieldState>, TemporalErrorCode> {
  /** What a form reads for an end now: its date and time in ISO 8601, or a text that stands for none as it is. */
  getSubmittedText(endpoint: DateTimeRangeFieldEndpoint): string
}

export type DateTimeRangeFieldConnectionOptions = RangeInputOptions<DateTimeRangeFieldController>
export type DateTimeRangeFieldOptions = DateTimeRangeFieldControllerOptions & RangeFieldPageOptions

export type DateTimeRangeFieldValueChangeHandler = NonNullable<DateTimeRangeFieldOptions['onValueChange']>
export type DateTimeRangeFieldStartInputStateChangeHandler = NonNullable<DateTimeRangeFieldOptions['onStartInputStateChange']>
export type DateTimeRangeFieldEndInputStateChangeHandler = NonNullable<DateTimeRangeFieldOptions['onEndInputStateChange']>
export type DateTimeRangeFieldUpdateHandler = NonNullable<DateTimeRangeFieldOptions['onUpdate']>

export type DateTimeRangeFieldConnection =
  RangeInputConnection<DateTimeValue, DateTimeRangeFieldState, DateTimeRangeFieldEvent, DateTimeRangeFieldConfiguration>

export function createDateTimeRangeFieldController(options: DateTimeRangeFieldControllerOptions): DOMTemporalResult<DateTimeRangeFieldController> {
  return createPageRangeField(dateTimeInput, options, createPortableDateTimeRangeFieldController<KeyboardInput, DateTimeRangeFieldCommand>)
}

/** The attributes that the date-time range field connection projects on the input of an end, for server rendering and hydration. */
export function getDateTimeRangeFieldInputAttributes(
  controller: Pick<DateTimeRangeFieldController, 'configuration' | 'getInteraction'>, endpoint: DateTimeRangeFieldEndpoint,
): Readonly<Record<string, string | undefined>> {
  return getRangeInputAttributes(dateTimeInput, controller, endpoint)
}

/** Connects a date-time range field to its two inputs. */
export function connectDateTimeRangeField(options: DateTimeRangeFieldConnectionOptions): DateTimeRangeFieldConnection {
  return new DOMRangeField(dateTimeInput, options)
}

export function createDateTimeRangeField(options: DateTimeRangeFieldOptions): FacadeConnection<DateTimeRangeFieldConnection> {
  return unwrap(tryCreateDateTimeRangeField(options))
}

export function tryCreateDateTimeRangeField(options: DateTimeRangeFieldOptions): DOMTemporalResult<FacadeConnection<DateTimeRangeFieldConnection>> {
  return createDOMTemporalFacadeConnection(options, (
    { startInput, endInput, message, onUpdate, ...rules }: DateTimeRangeFieldOptions,
  ): DOMTemporalResult<DateTimeRangeFieldConnection> => {
    const controller = createDateTimeRangeFieldController(rules)
    return controller.ok ? { ok: true, value: connectDateTimeRangeField({ controller: controller.value, startInput, endInput, message, onUpdate }) } : controller
  })
}
