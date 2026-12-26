import type { FacadeConnection } from '@sectile/core/adapter-runtime'
import { unwrap } from '@sectile/core/result'
import type { RevisionSnapshot } from '@sectile/core/revision'
import type { TemporalErrorCode } from '@sectile/temporal'
import {
  createDateRangeFieldController as createPortableDateRangeFieldController,
  type DateRangeFieldCommand,
  type DateRangeFieldConfiguration as PortableDateRangeFieldConfiguration,
  type DateRangeFieldController as PortableDateRangeFieldController,
  type DateRangeFieldControllerOptions as PortableDateRangeFieldControllerOptions,
  type DateRangeFieldControlledValues,
  type DateRangeFieldEndpoint,
  type DateRangeFieldEvent,
  type DateRangeFieldState,
} from '@sectile/temporal/date-range-field'
import type { DateValue } from '@sectile/temporal/date-field'
import type { KeyboardInput } from '../interaction/keyboard.js'
import type { PageConfigured } from '../internal/page-configuration.js'
import { dateInput } from './internal/input-kinds.js'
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

export { tryCreateDateRangeFieldState } from '@sectile/temporal/date-range-field'
export type { DateRangeFieldControlledValues, DateRangeFieldPolicies, DateRangeFieldState } from '@sectile/temporal/date-range-field'

/** What an application can change while the field is in use. What it leaves out takes its default. */
export interface DateRangeFieldConfiguration extends PortableDateRangeFieldConfiguration, RangeFieldPageConfiguration {}

export interface DateRangeFieldControllerOptions
  extends DateRangeFieldConfiguration, Omit<PortableDateRangeFieldControllerOptions, keyof PortableDateRangeFieldConfiguration> {}

export interface DateRangeFieldController
  extends Omit<PortableDateRangeFieldController<KeyboardInput, DateRangeFieldCommand>, 'configure'>,
  PageConfigured<DateRangeFieldConfiguration, DateRangeFieldControlledValues, RevisionSnapshot<DateRangeFieldState>, TemporalErrorCode> {
  /** What a form reads for an end now: its date in ISO 8601, or a text that stands for none as it is. */
  getSubmittedText(endpoint: DateRangeFieldEndpoint): string
}

export type DateRangeFieldConnectionOptions = RangeInputOptions<DateRangeFieldController>
export type DateRangeFieldOptions = DateRangeFieldControllerOptions & RangeFieldPageOptions

export type DateRangeFieldValueChangeHandler = NonNullable<DateRangeFieldOptions['onValueChange']>
export type DateRangeFieldStartInputStateChangeHandler = NonNullable<DateRangeFieldOptions['onStartInputStateChange']>
export type DateRangeFieldEndInputStateChangeHandler = NonNullable<DateRangeFieldOptions['onEndInputStateChange']>
export type DateRangeFieldUpdateHandler = NonNullable<DateRangeFieldOptions['onUpdate']>

export type DateRangeFieldConnection =
  RangeInputConnection<DateValue, DateRangeFieldState, DateRangeFieldEvent, DateRangeFieldConfiguration>

export function createDateRangeFieldController(options: DateRangeFieldControllerOptions): DOMTemporalResult<DateRangeFieldController> {
  return createPageRangeField(dateInput, options, createPortableDateRangeFieldController<KeyboardInput, DateRangeFieldCommand>)
}

/** The attributes that the date range field connection projects on the input of an end, for server rendering and hydration. */
export function getDateRangeFieldInputAttributes(
  controller: Pick<DateRangeFieldController, 'configuration' | 'getInteraction'>, endpoint: DateRangeFieldEndpoint,
): Readonly<Record<string, string | undefined>> {
  return getRangeInputAttributes(dateInput, controller, endpoint)
}

/** Connects a date range field to its two inputs. */
export function connectDateRangeField(options: DateRangeFieldConnectionOptions): DateRangeFieldConnection {
  return new DOMRangeField(dateInput, options)
}

export function createDateRangeField(options: DateRangeFieldOptions): FacadeConnection<DateRangeFieldConnection> {
  return unwrap(tryCreateDateRangeField(options))
}

export function tryCreateDateRangeField(options: DateRangeFieldOptions): DOMTemporalResult<FacadeConnection<DateRangeFieldConnection>> {
  return createDOMTemporalFacadeConnection(options, (
    { startInput, endInput, message, onUpdate, ...rules }: DateRangeFieldOptions,
  ): DOMTemporalResult<DateRangeFieldConnection> => {
    const controller = createDateRangeFieldController(rules)
    return controller.ok ? { ok: true, value: connectDateRangeField({ controller: controller.value, startInput, endInput, message, onUpdate }) } : controller
  })
}
