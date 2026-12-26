import type { FacadeConnection } from '@sectile/core/adapter-runtime'
import { unwrap } from '@sectile/core/result'
import type { RevisionSnapshot } from '@sectile/core/revision'
import type { TemporalErrorCode } from '@sectile/temporal'
import {
  createDateTimeFieldController as createPortableDateTimeFieldController,
  type DateTimeFieldConfiguration as PortableDateTimeFieldConfiguration,
  type DateTimeFieldController as PortableDateTimeFieldController,
  type DateTimeFieldControllerOptions as PortableDateTimeFieldControllerOptions,
  type DateTimeFieldControlledValues,
  type DateTimeFieldEvent,
  type DateTimeFieldState,
  type DateTimeValue,
} from '@sectile/temporal/date-time-field'
import type { KeyboardInput } from '../interaction/keyboard.js'
import type { PageConfigured } from '../internal/page-configuration.js'
import type { FieldInputConnection, FieldInputOptions, FieldPageOptions } from '../text/field-input.js'
import { dateTimeInput } from './internal/input-kinds.js'
import { createPageField, DOMSegmentField, getSegmentInputAttributes, type NativeFieldConfiguration } from './internal/segment-input.js'
import { createDOMTemporalFacadeConnection, type DOMTemporalResult } from './internal/temporal.result.js'

export { formatDateTimeRange, formatDateTimeValue } from '@sectile/temporal/date-time-field'
export type {
  DateTimeFieldControlledValues, DateTimeFieldFormat, DateTimeFieldState, DateTimeRange, DateTimeValue,
} from '@sectile/temporal/date-time-field'
export { getDateTimeFieldPlaceholder } from './internal/input-kinds.js'

/** What an application can change while the field is in use. What it leaves out takes its default. */
export interface DateTimeFieldConfiguration extends PortableDateTimeFieldConfiguration, NativeFieldConfiguration {}

export interface DateTimeFieldControllerOptions
  extends DateTimeFieldConfiguration, Omit<PortableDateTimeFieldControllerOptions, keyof PortableDateTimeFieldConfiguration> {}

export interface DateTimeFieldController
  extends Omit<PortableDateTimeFieldController<KeyboardInput>, 'configure'>,
  PageConfigured<DateTimeFieldConfiguration, DateTimeFieldControlledValues, RevisionSnapshot<DateTimeFieldState>, TemporalErrorCode> {
  /** What a form reads now: the date and time that the text stands for in ISO 8601, or a text that stands for none as it is. */
  getSubmittedText(): string
}

export type DateTimeFieldConnectionOptions = FieldInputOptions<DateTimeFieldController>
export type DateTimeFieldOptions = DateTimeFieldControllerOptions & FieldPageOptions

export type DateTimeFieldValueChangeHandler = NonNullable<DateTimeFieldOptions['onValueChange']>
export type DateTimeFieldInputStateChangeHandler = NonNullable<DateTimeFieldOptions['onInputStateChange']>
export type DateTimeFieldUpdateHandler = NonNullable<DateTimeFieldOptions['onUpdate']>

export interface DateTimeFieldConnection
  extends FieldInputConnection<DateTimeFieldState, DateTimeFieldEvent, DateTimeFieldConfiguration, DateTimeFieldControlledValues, TemporalErrorCode> {
  getValue(): DateTimeValue | null
}

export function createDateTimeFieldController(options: DateTimeFieldControllerOptions): DOMTemporalResult<DateTimeFieldController> {
  return createPageField(dateTimeInput, options, createPortableDateTimeFieldController<KeyboardInput>)
}

/** The attributes that the date-time field connection projects on its input, for server rendering and hydration. */
export function getDateTimeFieldInputAttributes(
  controller: Pick<DateTimeFieldController, 'configuration' | 'getInteraction'>,
): Readonly<Record<string, string | undefined>> {
  return getSegmentInputAttributes(dateTimeInput, controller)
}

/** Connects a date-time field to its input. */
export function connectDateTimeField(options: DateTimeFieldConnectionOptions): DateTimeFieldConnection {
  return new DOMSegmentField(dateTimeInput, options)
}

export function createDateTimeField(options: DateTimeFieldOptions): FacadeConnection<DateTimeFieldConnection> {
  return unwrap(tryCreateDateTimeField(options))
}

export function tryCreateDateTimeField(options: DateTimeFieldOptions): DOMTemporalResult<FacadeConnection<DateTimeFieldConnection>> {
  return createDOMTemporalFacadeConnection(options, ({ input, message, onUpdate, ...rules }: DateTimeFieldOptions): DOMTemporalResult<DateTimeFieldConnection> => {
    const controller = createDateTimeFieldController(rules)
    return controller.ok ? { ok: true, value: connectDateTimeField({ controller: controller.value, input, message, onUpdate }) } : controller
  })
}
