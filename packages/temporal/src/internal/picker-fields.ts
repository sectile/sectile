/** The text fields of a picker. Each shows a part of the value, and asks the picker for what a person types into it. */
import { unwrap } from '@sectile/core/result'
import type { TemporalResult } from '../error.js'
import { createFieldController, type FieldConfiguration, type FieldController } from './field-controller.js'
import {
  prepareField,
  sameValue,
  writeFieldValue,
  type FieldDefinition,
  type FieldEvent,
  type FieldPolicies,
  type FieldState,
  type FieldStyle,
} from './field-transition.js'
import { ok } from './foundation.js'
import type { PickerAccess, PickerPart, PickerPartCheck } from './picker-controller.js'
import { createRangeFieldController, type RangeFieldController } from './range-field-controller.js'
import type { RangeEndpoint, RangeFieldCommand, RangeFieldEvent, RangeFieldState, RangeFieldValue } from './range-field.js'

/** How a field and its picker understand each other. `Rules` are the format and the policies of the field. */
export interface PickerFieldTerms<Configuration, State, Event, Value, Rules> {
  readonly configuration: (configuration: Configuration) => Rules
  readonly read: (state: State) => Value | null
  /** The event that puts a typed value into the picker, or null for one that the picker has no use for. */
  readonly ask: (value: Value | null, picker: { readonly state: State; readonly configuration: Configuration }) => TemporalResult<Event | null>
  /** Whether an event has put another value in the place of what is typed here. */
  readonly replaces: (event: Event, state: State) => boolean
}

type Field<Value, Part extends string, Style> = FieldController<Value, FieldConfiguration<Value, Part, Style>, FieldState<Value> & Style, FieldEvent<Value>, unknown>
type RangeField<Value, Part extends string, Style> =
  RangeFieldController<Value, FieldConfiguration<Value, Part, Style>, RangeFieldState<Value, Style>, RangeFieldEvent<Value>, unknown, RangeFieldCommand>

type FromPicker = 'configure' | 'syncControlledValues'

/** A field of a picker. It has the rules and the value of the picker, so nobody else gives it any. */
export type PickerField<Controller, Configuration> = Omit<Controller, FromPicker> & {
  /** The rules that the field has now. */
  readonly configuration: Configuration
}

/** What everybody but the picker gets of a field. */
function lend<Configuration, Controller extends Readonly<Record<FromPicker, unknown>>>(
  { configure: _configure, syncControlledValues: _syncControlledValues, ...field }: Controller, configuration: () => Configuration,
): PickerField<Controller, Configuration> {
  return Object.freeze(Object.defineProperty(field, 'configuration', { enumerable: true, get: configuration })) as unknown as PickerField<Controller, Configuration>
}

/** Checks a format, and that it can write the values that `reads` name. A text that only shows a value needs no more than this. */
export function pickerText<Configuration, State, Value, Part extends string, Style extends FieldStyle>(
  field: FieldDefinition<Value, Part, Style>,
  configuration: (configuration: Configuration) => Style & { readonly policies?: FieldPolicies<Value, NoInfer<Part>> },
  ...reads: readonly ((state: State) => Value | null)[]
): { readonly prepare: (configuration: Configuration) => TemporalResult<PickerPartCheck<State>> } {
  return {
    prepare: (given) => {
      const rules = configuration(given), setup = prepareField(field, rules, rules.policies ?? {})
      return setup.ok ? ok((state) => {
        for (const read of reads) {
          const written = writeFieldValue(setup.value, read(state))
          if (!written.ok) return written
        }
        return ok(true)
      }) : setup
    },
  }
}

/** A field for the value of a picker, or for a part of it such as the time. */
export function pickerField<Configuration, State, Event, Value, Part extends string, Style extends FieldStyle>(
  field: FieldDefinition<Value, Part, Style>, terms: PickerFieldTerms<Configuration, State, Event, Value, FieldConfiguration<Value, Part, Style>>,
): PickerPart<Configuration, State, Event, PickerField<Field<Value, Part, Style>, FieldConfiguration<Value, Part, Style>>> {
  const { read, replaces } = terms
  return {
    ...pickerText<Configuration, State, Value, Part, Style>(field, terms.configuration, read),
    link: (picker, { toFieldEvent, unsupported }) => {
      let controller: Field<Value, Part, Style> | undefined, lent: PickerField<Field<Value, Part, Style>, FieldConfiguration<Value, Part, Style>> | undefined
      const configuration = (): FieldConfiguration<Value, Part, Style> => terms.configuration(picker.configuration())
      const { answer, ...asking } = askPicker(terms, picker, (value) => controller?.syncControlledValues({ value }))
      return {
        answer,
        controller: () => lent ??= lend(controller = unwrap(createFieldController(
          field, { ...configuration(), value: read(picker.state()), onValueChange: asking.onValueChange },
          { toEvent: (input: unknown) => toFieldEvent?.(input) ?? null, unsupported, admit: asking.admit },
        )), configuration),
        follow: ({ configured, restarted, event }) => {
          if (controller === undefined) return
          const value = read(picker.state())
          if (configured) controller.configure(configuration(), { value })
          else if (!sameValue(field, controller.getSnapshot().state.value, value)) controller.syncControlledValues({ value })
          // A text that is being composed belongs to the input method until it is done.
          if (restarted || (event !== undefined && replaces(event, picker.state()) && controller.getSnapshot().state.inputState.composition === null)) {
            controller.handleEvent('cancel')
          }
        },
      }
    },
  }
}

const ENDPOINTS = ['start', 'end'] as const

/**
 * The two fields of a picker of ranges. An end that is typed alone stays in its field until the range is complete. The
 * fields and the picker have the same rules, so a range that the fields take is one that the picker takes.
 */
export function pickerRangeField<Configuration, State, Event, Value, Part extends string, Style extends FieldStyle>(
  field: FieldDefinition<Value, Part, Style>,
  terms: PickerFieldTerms<Configuration, State, Event, RangeFieldValue<Value>, FieldConfiguration<Value, Part, Style>>,
): PickerPart<Configuration, State, Event, PickerField<RangeField<Value, Part, Style>, FieldConfiguration<Value, Part, Style>>> {
  const { read, replaces } = terms
  return {
    // Every format can write every date, so there is no value to check.
    ...pickerText<Configuration, State, Value, Part, Style>(field, terms.configuration),
    link: (picker, { toFieldEvent, unsupported }) => {
      let controller: RangeField<Value, Part, Style> | undefined
      let lent: PickerField<RangeField<Value, Part, Style>, FieldConfiguration<Value, Part, Style>> | undefined
      const configuration = (): FieldConfiguration<Value, Part, Style> => terms.configuration(picker.configuration())
      const { answer, onValueChange } = askPicker(terms, picker, (value) => controller?.syncControlledValues({ value }))
      return {
        answer,
        controller: () => lent ??= lend(controller = unwrap(createRangeFieldController(
          field, { ...configuration(), value: read(picker.state()), onValueChange },
          {
            toEvent: (input: unknown, { active }) => {
              const event = toFieldEvent?.(input) ?? null
              return event === null ? null : { type: 'field', endpoint: active, event }
            },
            toEffect: (command) => command, unsupported,
          },
        )), configuration),
        follow: ({ configured, restarted, event }) => {
          if (controller === undefined) return
          const value = read(picker.state()), { value: shown } = controller.getSnapshot().state
          const replaced = restarted || (event !== undefined && replaces(event, picker.state()))
          if (replaced || configured) {
            controller.configure(configuration(), { value, ...(replaced && { startValue: null, endValue: null }) })
          } else if (!ENDPOINTS.every((endpoint) => sameValue(field, shown?.[endpoint] ?? null, value?.[endpoint] ?? null))) {
            controller.syncControlledValues({ value })
          }
          if (!replaced) return
          const composes = (endpoint: RangeEndpoint): boolean => controller!.getSnapshot().state[endpoint].inputState.composition !== null
          for (const endpoint of ENDPOINTS) if (restarted || !composes(endpoint)) controller.handleEvent({ type: 'field', endpoint, event: 'cancel' })
        },
      }
    },
  }
}

/** What a field does with a value that a person has typed. `show` puts the value that the picker holds into the field. */
function askPicker<Configuration, State, Event, Value>(
  { ask, read }: Pick<PickerFieldTerms<Configuration, State, Event, Value, never>, 'ask' | 'read'>,
  { state, configuration, admits, send, waits }: PickerAccess<Configuration, State, Event>,
  show: (value: Value | null) => void,
): { readonly answer: () => void; readonly admit: (value: Value | null) => TemporalResult<unknown>; readonly onValueChange: (value: Value | null) => void } {
  const eventOf = (value: Value | null): TemporalResult<Event | null> => ask(value, { state: state(), configuration: configuration() })
  const answer = (): void => { show(read(state())) }
  return {
    answer,
    admit: (value) => {
      const event = eventOf(value)
      return event.ok && event.value !== null ? admits(event.value) : event
    },
    onValueChange: (value) => {
      const event = eventOf(value)
      if (event.ok && event.value !== null) send(event.value)
      // The picker may name the value in another way, or have the same one still.
      if (!waits()) answer()
    },
  }
}
