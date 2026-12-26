import type { FacadeConnection } from '@sectile/core/adapter-runtime'
import { unwrap } from '@sectile/core/result'
import type { RevisionSnapshot } from '@sectile/core/revision'
import type { TemporalErrorCode } from '@sectile/temporal'
import {
  createTimeFieldController as createPortableTimeFieldController,
  type TimeFieldConfiguration as PortableTimeFieldConfiguration,
  type TimeFieldController as PortableTimeFieldController,
  type TimeFieldControllerOptions as PortableTimeFieldControllerOptions,
  type TimeFieldControlledValues,
  type TimeFieldEvent,
  type TimeFieldState,
  type TimeValue,
} from '@sectile/temporal/time-field'
import type { KeyboardInput } from '../interaction/keyboard.js'
import type { PageConfigured } from '../internal/page-configuration.js'
import type { FieldInputConnection, FieldInputOptions, FieldPageOptions } from '../text/field-input.js'
import { timeInput } from './internal/input-kinds.js'
import { createPageField, DOMSegmentField, getSegmentInputAttributes, type NativeFieldConfiguration } from './internal/segment-input.js'
import { createDOMTemporalFacadeConnection, type DOMTemporalResult } from './internal/temporal.result.js'

export { formatTimeValue } from '@sectile/temporal/time-field'
export type { TimeFieldControlledValues, TimeFieldFormat, TimeFieldState, TimeValue } from '@sectile/temporal/time-field'
export { getTimeFieldPlaceholder } from './internal/input-kinds.js'

/** What an application can change while the field is in use. What it leaves out takes its default. */
export interface TimeFieldConfiguration extends PortableTimeFieldConfiguration, NativeFieldConfiguration {}

export interface TimeFieldControllerOptions
  extends TimeFieldConfiguration, Omit<PortableTimeFieldControllerOptions, keyof PortableTimeFieldConfiguration> {}

export interface TimeFieldController
  extends Omit<PortableTimeFieldController<KeyboardInput>, 'configure'>,
  PageConfigured<TimeFieldConfiguration, TimeFieldControlledValues, RevisionSnapshot<TimeFieldState>, TemporalErrorCode> {
  /** What a form reads now: the time that the text stands for in ISO 8601, or a text that stands for none as it is. */
  getSubmittedText(): string
}

export type TimeFieldConnectionOptions = FieldInputOptions<TimeFieldController>
export type TimeFieldOptions = TimeFieldControllerOptions & FieldPageOptions

export type TimeFieldValueChangeHandler = NonNullable<TimeFieldOptions['onValueChange']>
export type TimeFieldInputStateChangeHandler = NonNullable<TimeFieldOptions['onInputStateChange']>
export type TimeFieldUpdateHandler = NonNullable<TimeFieldOptions['onUpdate']>

export interface TimeFieldConnection
  extends FieldInputConnection<TimeFieldState, TimeFieldEvent, TimeFieldConfiguration, TimeFieldControlledValues, TemporalErrorCode> {
  getValue(): TimeValue | null
}

export function createTimeFieldController(options: TimeFieldControllerOptions): DOMTemporalResult<TimeFieldController> {
  return createPageField(timeInput, options, createPortableTimeFieldController<KeyboardInput>)
}

/** The attributes that the time field connection projects on its input, for server rendering and hydration. */
export function getTimeFieldInputAttributes(
  controller: Pick<TimeFieldController, 'configuration' | 'getInteraction'>,
): Readonly<Record<string, string | undefined>> {
  return getSegmentInputAttributes(timeInput, controller)
}

/** Connects a time field to its input. */
export function connectTimeField(options: TimeFieldConnectionOptions): TimeFieldConnection {
  return new DOMSegmentField(timeInput, options)
}

export function createTimeField(options: TimeFieldOptions): FacadeConnection<TimeFieldConnection> { return unwrap(tryCreateTimeField(options)) }

export function tryCreateTimeField(options: TimeFieldOptions): DOMTemporalResult<FacadeConnection<TimeFieldConnection>> {
  return createDOMTemporalFacadeConnection(options, ({ input, message, onUpdate, ...rules }: TimeFieldOptions): DOMTemporalResult<TimeFieldConnection> => {
    const controller = createTimeFieldController(rules)
    return controller.ok ? { ok: true, value: connectTimeField({ controller: controller.value, input, message, onUpdate }) } : controller
  })
}
