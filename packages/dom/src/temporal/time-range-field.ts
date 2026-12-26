import type { FacadeConnection } from '@sectile/core/adapter-runtime'
import { unwrap } from '@sectile/core/result'
import type { RevisionSnapshot } from '@sectile/core/revision'
import type { TemporalErrorCode } from '@sectile/temporal'
import {
  createTimeRangeFieldController as createPortableTimeRangeFieldController,
  type TimeRangeFieldCommand,
  type TimeRangeFieldConfiguration as PortableTimeRangeFieldConfiguration,
  type TimeRangeFieldController as PortableTimeRangeFieldController,
  type TimeRangeFieldControllerOptions as PortableTimeRangeFieldControllerOptions,
  type TimeRangeFieldControlledValues,
  type TimeRangeFieldEndpoint,
  type TimeRangeFieldEvent,
  type TimeRangeFieldState,
} from '@sectile/temporal/time-range-field'
import type { TimeValue } from '@sectile/temporal/time-field'
import type { KeyboardInput } from '../interaction/keyboard.js'
import type { PageConfigured } from '../internal/page-configuration.js'
import { timeInput } from './internal/input-kinds.js'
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

export { tryCreateTimeRangeFieldState } from '@sectile/temporal/time-range-field'
export type { TimeRange, TimeRangeFieldControlledValues, TimeRangeFieldPolicies, TimeRangeFieldState } from '@sectile/temporal/time-range-field'

/** What an application can change while the field is in use. What it leaves out takes its default. */
export interface TimeRangeFieldConfiguration extends PortableTimeRangeFieldConfiguration, RangeFieldPageConfiguration {}

export interface TimeRangeFieldControllerOptions
  extends TimeRangeFieldConfiguration, Omit<PortableTimeRangeFieldControllerOptions, keyof PortableTimeRangeFieldConfiguration> {}

export interface TimeRangeFieldController
  extends Omit<PortableTimeRangeFieldController<KeyboardInput, TimeRangeFieldCommand>, 'configure'>,
  PageConfigured<TimeRangeFieldConfiguration, TimeRangeFieldControlledValues, RevisionSnapshot<TimeRangeFieldState>, TemporalErrorCode> {
  /** What a form reads for an end now: its time in ISO 8601, or a text that stands for none as it is. */
  getSubmittedText(endpoint: TimeRangeFieldEndpoint): string
}

export type TimeRangeFieldConnectionOptions = RangeInputOptions<TimeRangeFieldController>
export type TimeRangeFieldOptions = TimeRangeFieldControllerOptions & RangeFieldPageOptions

export type TimeRangeFieldValueChangeHandler = NonNullable<TimeRangeFieldOptions['onValueChange']>
export type TimeRangeFieldStartInputStateChangeHandler = NonNullable<TimeRangeFieldOptions['onStartInputStateChange']>
export type TimeRangeFieldEndInputStateChangeHandler = NonNullable<TimeRangeFieldOptions['onEndInputStateChange']>
export type TimeRangeFieldUpdateHandler = NonNullable<TimeRangeFieldOptions['onUpdate']>

export type TimeRangeFieldConnection =
  RangeInputConnection<TimeValue, TimeRangeFieldState, TimeRangeFieldEvent, TimeRangeFieldConfiguration>

export function createTimeRangeFieldController(options: TimeRangeFieldControllerOptions): DOMTemporalResult<TimeRangeFieldController> {
  return createPageRangeField(timeInput, options, createPortableTimeRangeFieldController<KeyboardInput, TimeRangeFieldCommand>)
}

/** The attributes that the time range field connection projects on the input of an end, for server rendering and hydration. */
export function getTimeRangeFieldInputAttributes(
  controller: Pick<TimeRangeFieldController, 'configuration' | 'getInteraction'>, endpoint: TimeRangeFieldEndpoint,
): Readonly<Record<string, string | undefined>> {
  return getRangeInputAttributes(timeInput, controller, endpoint)
}

/** Connects a time range field to its two inputs. */
export function connectTimeRangeField(options: TimeRangeFieldConnectionOptions): TimeRangeFieldConnection {
  return new DOMRangeField(timeInput, options)
}

export function createTimeRangeField(options: TimeRangeFieldOptions): FacadeConnection<TimeRangeFieldConnection> {
  return unwrap(tryCreateTimeRangeField(options))
}

export function tryCreateTimeRangeField(options: TimeRangeFieldOptions): DOMTemporalResult<FacadeConnection<TimeRangeFieldConnection>> {
  return createDOMTemporalFacadeConnection(options, (
    { startInput, endInput, message, onUpdate, ...rules }: TimeRangeFieldOptions,
  ): DOMTemporalResult<TimeRangeFieldConnection> => {
    const controller = createTimeRangeFieldController(rules)
    return controller.ok ? { ok: true, value: connectTimeRangeField({ controller: controller.value, startInput, endInput, message, onUpdate }) } : controller
  })
}
