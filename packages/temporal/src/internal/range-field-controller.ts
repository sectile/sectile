/** The two fields of a range without a screen. Its owner may hold the range and both texts. */
import type { InteractionIntent } from '@sectile/core/interaction'
import {
  createConfiguredController,
  type ConfiguredController,
  type ConfiguredRuntime,
  type ControlHost,
  type PreviewedController,
} from '@sectile/core/owned-controller'
import { sameTextEditingState, TextDraftTracker, valueFieldIntent, type TextEditingState } from '@sectile/core/text'
import type { TemporalErrorCode, TemporalResult } from '../error.js'
import {
  createFieldTextReader,
  editsText,
  followComposedText,
  followField,
  forgetComposedText,
  hasDraft,
  isEditable,
  type FieldConfiguration,
  type FieldTextMemory,
  type FieldTextReader,
  type FieldTextTerms,
} from './field-controller.js'
import { sameValue, type FieldDefinition, type FieldStyle } from './field-transition.js'
import { ok } from './foundation.js'
import { createMachineUpdate } from './machine.js'
import {
  changeRangeFieldState,
  editRangeField,
  prepareRangeField,
  tryCreateRangeFieldState,
  type RangeEndpoint,
  type RangeFieldCommand,
  type RangeFieldEnds,
  type RangeFieldEvent,
  type RangeFieldSetup,
  type RangeFieldState,
  type RangeFieldValue,
} from './range-field.js'

export interface RangeFieldControlledValues<Value> {
  /** Null says nothing about an end that a person has entered alone. */
  readonly value?: RangeFieldValue<Value> | null
  readonly startInputState?: TextEditingState
  readonly endInputState?: TextEditingState
}

/** The ends of a range that is not complete. The field always keeps them itself. */
export interface RangeFieldLoneEnds<Value> {
  readonly startValue?: Value | null
  readonly endValue?: Value | null
}

export interface RangeFieldControllerListeners<Value> {
  readonly defaultValue?: RangeFieldValue<Value> | null
  /** An end of a range that is not complete yet. It counts only without a value. */
  readonly defaultStartValue?: Value | null
  readonly defaultEndValue?: Value | null
  readonly defaultStartInputState?: TextEditingState
  readonly defaultEndInputState?: TextEditingState
  /** Runs for a complete range, and with null once it is not complete any more. */
  readonly onValueChange?: (value: RangeFieldValue<Value> | null) => void
  readonly onStartInputStateChange?: (value: TextEditingState, previousValue: TextEditingState) => void
  readonly onEndInputStateChange?: (value: TextEditingState, previousValue: TextEditingState) => void
}

export interface RangeFieldController<Value, Configuration, State, Event, Input, Effect> extends ConfiguredController<
  Configuration, State, Event, Input, Effect, RangeFieldControlledValues<Value> & RangeFieldLoneEnds<Value>, TemporalErrorCode
>, PreviewedController<State, Event, TemporalErrorCode> {
  /** What each end knows about its text. */
  readonly fields: Readonly<Record<RangeEndpoint, FieldTextReader<Value>>>
}

type Setup<Value, Part extends string, Style extends FieldStyle> = RangeFieldSetup<Value, Part, Style> & { readonly editable: boolean }

const ENDPOINTS = ['start', 'end'] as const

export function createRangeFieldController<Value, Part extends string, Style extends FieldStyle, Input, Effect>(
  field: FieldDefinition<Value, Part, Style>,
  options: FieldConfiguration<Value, Part, Style> & RangeFieldControlledValues<Value> & RangeFieldControllerListeners<Value>,
  host: ControlHost<Input, RangeFieldEvent<Value>, RangeFieldCommand, Effect, RangeFieldState<Value, Style>>,
): TemporalResult<RangeFieldController<
  Value, FieldConfiguration<Value, Part, Style>, RangeFieldState<Value, Style>, RangeFieldEvent<Value>, Input, Effect
>> {
  type Values = RangeFieldControlledValues<Value> & RangeFieldLoneEnds<Value>
  type State = RangeFieldState<Value, Style>
  type Configuration = FieldConfiguration<Value, Part, Style>
  type Ends = Readonly<Record<RangeEndpoint, Value | null>>
  const { value: ownedValue, defaultValue = null, defaultStartValue = null, defaultEndValue = null } = options
  const controlled = { value: ownedValue !== undefined, start: options.startInputState !== undefined, end: options.endInputState !== undefined }
  const remember = (): FieldTextMemory<Value, Part, Style> => ({ drafts: new TextDraftTracker(), written: undefined })
  const memories = { start: remember(), end: remember() }
  const terms = ({ editable, ...setup }: Setup<Value, Part, Style>, endpoint: RangeEndpoint): FieldTextTerms<Value, Part, Style> =>
    ({ setup: { ...setup[endpoint], editable }, memory: memories[endpoint] })
  /** The ends that the owner of the range was asked for last. Without both of them it holds none of them. */
  let asked: Ends | undefined
  const textValue = (endpoint: RangeEndpoint) => ({
    controlled: controlled[endpoint],
    read: (state: State) => state[endpoint].inputState,
    same: sameTextEditingState,
    notify: (next: TextEditingState, previous: TextEditingState) => {
      if (endpoint === 'start') options.onStartInputStateChange?.(next, previous)
      else options.onEndInputStateChange?.(next, previous)
    },
    yields: true,
  })
  const loneEnd = (endpoint: RangeEndpoint) => ({ controlled: false, read: (state: State) => state[endpoint].value as Exclude<Value, undefined> | null, notify: () => {} })
  const created: TemporalResult<ConfiguredRuntime<Configuration, Setup<Value, Part, Style>, State, RangeFieldEvent<Value>, Input, Effect, Values, TemporalErrorCode>> =
  createConfiguredController<
    Configuration, Setup<Value, Part, Style>, State, RangeFieldEvent<Value>, RangeFieldCommand, Input, Effect, Values, TemporalErrorCode
  >({
    name: `${field.kind} range field`,
    prepare: (configuration) => {
      const setup = prepareRangeField(field, { start: configuration, end: configuration }, configuration.policies ?? {})
      return setup.ok ? ok({ ...setup.value, editable: isEditable(configuration) }) : setup
    },
    create: ({ start: { notation: { style } }, editable }) => {
      const value = ownedValue === undefined ? defaultValue : ownedValue
      const startInputState = editable ? options.startInputState ?? options.defaultStartInputState : undefined
      const endInputState = editable ? options.endInputState ?? options.defaultEndInputState : undefined
      const { format } = style as { readonly format?: NonNullable<Style['format']> }
      return tryCreateRangeFieldState(field, {
        ...(value === null ? { startValue: defaultStartValue, endValue: defaultEndValue } : { value }),
        ...(startInputState && { startInputState }), ...(endInputState && { endInputState }),
        ...(format !== undefined && { startFormat: format, endFormat: format }),
      }, style)
    },
    values: {
      startInputState: textValue('start'),
      endInputState: textValue('end'),
      startValue: loneEnd('start'),
      endValue: loneEnd('end'),
      value: {
        controlled: controlled.value,
        read: ({ value }) => value,
        same: (left, right) => left === right
          || (left !== null && right !== null && sameValue(field, left.start, right.start) && sameValue(field, left.end, right.end)),
        notify: (next) => { options.onValueChange?.(next) },
        // The fields show what a person proposed before the owner has answered.
        writes: (event) => intentOf(event) !== 'navigate' && editedEnd(event) === null,
      },
    },
    intent: intentOf,
    // The key that gives up a text belongs to whatever is around the fields while there is none.
    refine: (event, state) => {
      if (!created.ok) return event
      const setup = created.value.setup(), dirty = (endpoint: RangeEndpoint): boolean => hasDraft(setup[endpoint], state[endpoint])
      const gives = event === 'cancel' ? ENDPOINTS : typeof event === 'object' && event.type === 'field' && event.event === 'cancel' ? [event.endpoint] : null
      return gives === null || gives.some(dirty) ? event : null
    },
    apply: (setup, state, event) => {
      const update = editRangeField(setup, state, event), endpoint = editedEnd(event)
      if (!update.ok || endpoint === null) return update
      const { state: edited, commands } = update.value, end = followComposedText(terms(setup, endpoint), edited[endpoint])
      if (!end.ok) return end
      const next = changeRangeFieldState(field, edited, { [endpoint]: end.value })
      return next.ok ? createMachineUpdate(next.value, commands) : next
    },
    reconcile: (setup, previous, proposed) => {
      // One end alone says nothing to the owner, so the field keeps it.
      const asks = controlled.value && (previous.value !== null || proposed.value !== null)
      const end = (endpoint: RangeEndpoint): RangeFieldEnds<Value, Style>[RangeEndpoint] => {
        const { [endpoint]: before } = previous, { [endpoint]: after } = proposed
        const value = asks ? before.value : after.value, inputState = controlled[endpoint] ? before.inputState : after.inputState
        return value === after.value && inputState === after.inputState ? after
          : value === before.value && inputState === before.inputState ? before : Object.freeze({ ...after, value, inputState })
      }
      if (controlled.value) asked = { start: proposed.start.value, end: proposed.end.value }
      const kept = changeRangeFieldState(field, previous, { start: end('start'), end: end('end'), active: proposed.active })
      if (kept.ok) for (const endpoint of ENDPOINTS) {
        memories[endpoint].drafts.accept(hasDraft(setup[endpoint], proposed[endpoint]), kept.value[endpoint].inputState.snapshot.text)
        forgetComposedText(memories[endpoint], proposed[endpoint])
      }
      return kept
    },
    synchronize: (setup, state, { value = state.value, startValue, endValue, startInputState, endInputState, selection }) => {
      const before = created.ok ? created.value.setup() : setup
      const alone = startValue === undefined && endValue === undefined
        ? asked !== undefined && (asked.start === null || asked.end === null) ? asked
          : state.value === null ? { start: state.start.value, end: state.end.value } : undefined
        : { start: startValue ?? null, end: endValue ?? null }
      const ends: Ends = value ?? alone ?? { start: null, end: null }
      const follow = (endpoint: RangeEndpoint, inputState: TextEditingState | undefined) => followField(
        { ...terms(setup, endpoint), before: before[endpoint] }, state[endpoint],
        { value: ends[endpoint], ...(inputState && { inputState }), ...(controlled[endpoint] || selection === undefined || state.active !== endpoint ? {} : { selection }) },
      )
      const start = follow('start', startInputState); if (!start.ok) return start
      const end = follow('end', endInputState); if (!end.ok) return end
      const next = changeRangeFieldState(field, state, { start: start.value, end: end.value })
      if (!next.ok) return next
      asked = undefined
      for (const endpoint of ENDPOINTS) {
        memories[endpoint].drafts.settle()
        forgetComposedText(memories[endpoint], next.value[endpoint])
      }
      return createMachineUpdate(next.value)
    },
  }, options, host)
  if (!created.ok) return created
  const { controller: { search: _search, ...controller }, setup } = created.value
  const read = (endpoint: RangeEndpoint): FieldTextReader<Value> =>
    createFieldTextReader(() => setup()[endpoint], () => controller.getSnapshot().state[endpoint])
  return ok(Object.freeze({ ...controller, fields: Object.freeze({ start: read('start'), end: read('end') }) }))
}

/** The end whose text an event edits. */
function editedEnd(event: RangeFieldEvent<unknown>): RangeEndpoint | null {
  return typeof event === 'object' && event?.type === 'field' && editsText(event.event) ? event.endpoint : null
}

function intentOf(event: RangeFieldEvent<unknown>): InteractionIntent {
  return typeof event !== 'object' ? valueFieldIntent(event)
    : event?.type === 'focus' ? 'navigate' : valueFieldIntent(event?.type === 'field' ? event.event : undefined)
}
