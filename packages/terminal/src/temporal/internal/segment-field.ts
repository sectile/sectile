/** Fields for a date, a time or both, and for a range of them. The up and down keys change the part that the caret is in. */
import type { SectileError } from '@sectile/core'
import type { FacadeConnection } from '@sectile/core/adapter-runtime'
import type { TextEditingState } from '@sectile/core/text'
import type { TemporalErrorCode } from '@sectile/temporal'
import { unsupportedKey } from '../../choice/terminal-choice.js'
import type { TerminalConfiguredConnection } from '../../composite/terminal-control.js'
import type { TerminalKeyboardInput } from '../../keyboard.js'
import {
  TerminalTypedControl,
  TerminalValueInput,
  toValueInputEvent,
  type TerminalTypedController,
  type TerminalValueConnection,
  type ValueInputEvent,
} from '../../text/value-input.js'
import { configuredWithRequired, withRequiredRule, type RequiredConfiguration } from './required-rule.js'
import { createTerminalTemporalFacadeConnection, type TerminalTemporalResult } from './temporal.result.js'

export type SegmentKeyEvent = ValueInputEvent | 'increment-segment' | 'decrement-segment'
export type RangeEndpoint = 'start' | 'end'

export type RangeKeyEvent =
  | 'commit'
  | { readonly type: 'focus'; readonly endpoint: RangeEndpoint }
  | { readonly type: 'field'; readonly endpoint: RangeEndpoint; readonly event: SegmentKeyEvent }

interface TextState { readonly inputState: TextEditingState }

interface SegmentState<Value> extends TextState { readonly value: Value | null }

interface RangeState<Value> {
  readonly value: { readonly start: Value; readonly end: Value } | null
  readonly start: TextState
  readonly end: TextState
  readonly active: RangeEndpoint
}

/** What a field without a screen needs to know of a terminal. */
interface FieldHost<State, KeyEvent> {
  readonly toEvent: (input: TerminalKeyboardInput, state: State) => KeyEvent | null
  readonly unsupported: (input: TerminalKeyboardInput, name: string) => SectileError
}

interface FieldUpdate extends RequiredConfiguration { readonly onUpdate?: () => void }

export interface TerminalSegmentConnection<Value, Event, State, Configuration, Values>
  extends TerminalValueConnection<Event, State, Configuration, Values, TemporalErrorCode> {
  getValue(): Value | null
}

export interface TerminalRangeConnection<Value, Event, State, Configuration, Values>
  extends TerminalConfiguredConnection<Event, State, Configuration, Values, TemporalErrorCode> {
  getValue(): { readonly start: Value; readonly end: Value } | null
  /** The text to show for an end, which is the typed one until it is committed or given up. */
  getText(endpoint: RangeEndpoint): string
  /** Where the caret is in the text of an end. */
  getCaret(endpoint: RangeEndpoint): number
  /** Types a text at the caret of the end that a person is in, as a paste does. */
  handleTextInput(text: string): boolean
}

function toSegmentEvent(input: TerminalKeyboardInput, state: TextState): SegmentKeyEvent | null {
  if (input.altKey !== true && input.ctrlKey !== true) {
    if (input.key === 'up') return 'increment-segment'
    if (input.key === 'down') return 'decrement-segment'
  }
  return toValueInputEvent(input, state)
}

class TerminalSegmentField<Value, Event, State extends SegmentState<Value>, Configuration, Values>
  extends TerminalValueInput<
    Event, State, never, Configuration, Values, TerminalTypedController<Event, State, never, Configuration, Values, TemporalErrorCode>, TemporalErrorCode
  >
  implements TerminalSegmentConnection<Value, Event, State, Configuration, Values> {
  public getValue(): Value | null { return this.getSnapshot().state.value }
}

class TerminalRangeField<Value, Event, State extends RangeState<Value>, Effect, Configuration, Values>
  extends TerminalTypedControl<
    Event, State, Effect, Configuration, Values, TerminalTypedController<Event, State, Effect, Configuration, Values, TemporalErrorCode>, TemporalErrorCode
  >
  implements TerminalRangeConnection<Value, Event, State, Configuration, Values> {
  public getValue(): RangeState<Value>['value'] { return this.getSnapshot().state.value }
  public getText(endpoint: RangeEndpoint): string { return this.getSnapshot().state[endpoint].inputState.snapshot.text }
  public getCaret(endpoint: RangeEndpoint): number { return this.getSnapshot().state[endpoint].inputState.snapshot.selection.focusCodeUnitOffset }
}

export function createSegmentField<Value, Event, State extends SegmentState<Value>, Configuration, Values, Options extends Configuration & FieldUpdate>(
  options: Options,
  create: (options: Options, host: FieldHost<TextState, SegmentKeyEvent>) =>
    TerminalTemporalResult<TerminalTypedController<Event | SegmentKeyEvent, State, never, Configuration, Values, TemporalErrorCode>>,
): TerminalTemporalResult<FacadeConnection<TerminalSegmentConnection<Value, Event | SegmentKeyEvent, State, Configuration & RequiredConfiguration, Values>>> {
  return createTerminalTemporalFacadeConnection(options, (connected: Options) => {
    const created = create(withRequiredRule(connected), { toEvent: toSegmentEvent, unsupported: unsupportedKey })
    if (!created.ok) return created
    const { onUpdate } = connected, controller = configuredWithRequired(created.value)
    return { ok: true, value: new TerminalSegmentField<Value, Event | SegmentKeyEvent, State, Configuration & RequiredConfiguration, Values>(
      { controller, ...(onUpdate && { onUpdate }) }, toSegmentEvent,
    ) }
  })
}

export function createRangeField<Value, Event, State extends RangeState<Value>, Effect, Configuration, Values, Options extends Configuration & FieldUpdate>(
  options: Options,
  create: (options: Options, host: FieldHost<RangeState<Value>, RangeKeyEvent> & { readonly toEffect: (command: Effect) => Effect }) => TerminalTemporalResult<
    TerminalTypedController<Event | RangeKeyEvent, State, Effect, Configuration, Values, TemporalErrorCode>
    & { readonly fields: Readonly<Record<RangeEndpoint, { readDraft(): unknown }>> }
  >,
): TerminalTemporalResult<FacadeConnection<TerminalRangeConnection<Value, Event | RangeKeyEvent, State, Configuration & RequiredConfiguration, Values>>> {
  return createTerminalTemporalFacadeConnection(options, (connected: Options) => {
    const toEvent = (input: TerminalKeyboardInput, state: RangeState<Value>): RangeKeyEvent | null => {
      const { active: endpoint } = state, other = endpoint === 'start' ? 'end' : 'start'
      if (input.key === 'tab' && input.altKey !== true && input.ctrlKey !== true) {
        // From the last end the key goes on to what follows the field, and back from the first one.
        return other === (input.shiftKey === true ? 'start' : 'end') ? { type: 'focus', endpoint: other } : null
      }
      const event = toSegmentEvent(input, state[endpoint])
      if (event === null) return null
      // Two typed texts are taken together.
      return event === 'commit' && created.ok && created.value.fields[other].readDraft() !== null ? event : { type: 'field', endpoint, event }
    }
    const created: ReturnType<typeof create> = create(withRequiredRule(connected), { toEvent, toEffect: (command) => command, unsupported: unsupportedKey })
    if (!created.ok) return created
    const { onUpdate } = connected, controller = configuredWithRequired(created.value)
    return { ok: true, value: new TerminalRangeField<Value, Event | RangeKeyEvent, State, Effect, Configuration & RequiredConfiguration, Values>(
      { controller, ...(onUpdate && { onUpdate }) }, toEvent,
    ) }
  })
}
