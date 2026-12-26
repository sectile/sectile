import type { FacadeConnection } from '@sectile/core/adapter-runtime'
import { unwrap } from '@sectile/core/result'
import type { RevisionSnapshot } from '@sectile/core/revision'
import type { TemporalErrorCode } from '@sectile/temporal'
import {
  createDateFieldController as createPortableDateFieldController,
  type DateFieldConfiguration as PortableDateFieldConfiguration,
  type DateFieldController as PortableDateFieldController,
  type DateFieldControllerOptions as PortableDateFieldControllerOptions,
  type DateFieldControlledValues,
  type DateFieldEvent,
  type DateFieldState,
  type DateValue,
} from '@sectile/temporal/date-field'
import type { KeyboardInput } from '../interaction/keyboard.js'
import type { PageConfigured } from '../internal/page-configuration.js'
import type { FieldInputConnection, FieldInputOptions, FieldPageOptions } from '../text/field-input.js'
import { dateInput } from './internal/input-kinds.js'
import { createPageField, DOMSegmentField, getSegmentInputAttributes, type NativeFieldConfiguration } from './internal/segment-input.js'
import { createDOMTemporalFacadeConnection, type DOMTemporalResult } from './internal/temporal.result.js'

export { formatDateValue, parseDateValue } from '@sectile/temporal/date-field'
export type { DateFieldControlledValues, DateFieldFormat, DateFieldGranularity, DateFieldState, DateRange, DateValue } from '@sectile/temporal/date-field'
export { getDateFieldPlaceholder } from './internal/input-kinds.js'

/** What an application can change while the field is in use. What it leaves out takes its default. */
export interface DateFieldConfiguration extends PortableDateFieldConfiguration, NativeFieldConfiguration {}

export interface DateFieldControllerOptions
  extends DateFieldConfiguration, Omit<PortableDateFieldControllerOptions, keyof PortableDateFieldConfiguration> {}

export interface DateFieldController
  extends Omit<PortableDateFieldController<KeyboardInput>, 'configure'>,
  PageConfigured<DateFieldConfiguration, DateFieldControlledValues, RevisionSnapshot<DateFieldState>, TemporalErrorCode> {
  /** What a form reads now: the date that the text stands for in ISO 8601, or a text that stands for none as it is. */
  getSubmittedText(): string
}

export type DateFieldConnectionOptions = FieldInputOptions<DateFieldController>
export type DateFieldOptions = DateFieldControllerOptions & FieldPageOptions

export type DateFieldValueChangeHandler = NonNullable<DateFieldOptions['onValueChange']>
export type DateFieldInputStateChangeHandler = NonNullable<DateFieldOptions['onInputStateChange']>
export type DateFieldUpdateHandler = NonNullable<DateFieldOptions['onUpdate']>

export interface DateFieldConnection
  extends FieldInputConnection<DateFieldState, DateFieldEvent, DateFieldConfiguration, DateFieldControlledValues, TemporalErrorCode> {
  getValue(): DateValue | null
}

export function createDateFieldController(options: DateFieldControllerOptions): DOMTemporalResult<DateFieldController> {
  return createPageField(dateInput, options, createPortableDateFieldController<KeyboardInput>)
}

/** The attributes that the date field connection projects on its input, for server rendering and hydration. */
export function getDateFieldInputAttributes(
  controller: Pick<DateFieldController, 'configuration' | 'getInteraction'>,
): Readonly<Record<string, string | undefined>> {
  return getSegmentInputAttributes(dateInput, controller)
}

/** Connects a date field to its input. */
export function connectDateField(options: DateFieldConnectionOptions): DateFieldConnection {
  return new DOMSegmentField(dateInput, options)
}

export function createDateField(options: DateFieldOptions): FacadeConnection<DateFieldConnection> { return unwrap(tryCreateDateField(options)) }

export function tryCreateDateField(options: DateFieldOptions): DOMTemporalResult<FacadeConnection<DateFieldConnection>> {
  return createDOMTemporalFacadeConnection(options, ({ input, message, onUpdate, ...rules }: DateFieldOptions): DOMTemporalResult<DateFieldConnection> => {
    const controller = createDateFieldController(rules)
    return controller.ok ? { ok: true, value: connectDateField({ controller: controller.value, input, message, onUpdate }) } : controller
  })
}
