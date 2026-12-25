import type { InteractionIntent } from './interaction.js'
import { fail, freezeArray, ok } from './internal/kernel/foundation.js'
import { createMachineUpdate } from './internal/kernel/machine.js'
import { createConfiguredController, type ConfiguredController, type ControlHost } from './owned-controller.js'
import { unwrap } from './result.js'
import type { Result } from './shared.js'

const MAX_LENGTH = 128
const WHITE_SPACE = /\s/u
const DASH = /\p{Pd}/u

/** The cells of a code. The code is one text, so its characters stand in the first cells and leave no gap. */
export interface PinInputState {
  readonly values: readonly string[]
  /** The cell that the person is in. An edit from a cell after the first empty one happens in that empty one. */
  readonly current: number
  /**
   * Whether a character goes in front of the one in the current cell, as after a removal. Otherwise it takes the place
   * of that one.
   */
  readonly inserting: boolean
}

/**
 * `input` carries a typed or a pasted text. White space is no part of a code, and neither is a dash unless `accept`
 * takes the text with it, since people write codes in groups. A text that fills every cell replaces the code. A shorter
 * one goes in character by character from the current cell, and what finds no cell is left out. When a character that
 * would stand in a new cell is refused there, the whole text is.
 */
export type PinInputEvent =
  | 'next'
  | 'previous'
  | 'backspace'
  | 'delete'
  | { readonly type: 'focus'; readonly index: number }
  | { readonly type: 'input'; readonly value: string }

/** `complete` follows each accepted text that leaves a character in every cell. */
export type PinInputCommand =
  | { readonly type: 'focus-cell'; readonly index: number }
  | { readonly type: 'complete'; readonly value: string }

export interface PinInputPolicies {
  /** Whether a character may stand in a cell. It is asked of each character that is new in its cell. */
  readonly accept?: (value: string, index: number) => boolean
}

export type PinInputAcceptPredicate = NonNullable<PinInputPolicies['accept']>

export interface PinInputUpdate {
  readonly state: PinInputState
  readonly commands: readonly PinInputCommand[]
}

/** What an application can change while the code is being typed. What it leaves out takes its default. */
export interface PinInputConfiguration {
  /** The count of cells, at most 128. */
  readonly length: number
  readonly policies?: PinInputPolicies
  readonly disabled?: boolean
  readonly readOnly?: boolean
}

export interface PinInputControlledValues {
  /** A text that is longer than the cells is cut to them, and its owner hears of that. */
  readonly value?: string
}

export interface PinInputControllerOptions extends PinInputConfiguration, PinInputControlledValues {
  readonly defaultValue?: string
  readonly onValueChange?: (value: string) => void
  readonly onComplete?: (value: string) => void
}

/** A pin input without a screen. */
export type PinInputController<Input, Effect> = ConfiguredController<
  PinInputConfiguration, PinInputState, PinInputEvent, Input, Effect, PinInputControlledValues
>

type PinInputSetup = Pick<PinInputConfiguration, 'length' | 'policies'>

export function createPinInputState(length: number, value: string | readonly string[] = ''): PinInputState {
  return unwrap(tryCreatePinInputState(length, value))
}

/** The person starts in the first empty cell, or in the last one of a full code. */
export function tryCreatePinInputState(length: number, value: string | readonly string[] = ''): Result<PinInputState> {
  const checked = checkLength(length)
  if (!checked.ok) return checked
  const cells = typeof value === 'string' ? takeCharacters(value, length + 1) : value
  if (cells.length > length || !isCode(cells)) {
    return fail('construction', 'invalid-pin-input-value', 'Pin input values must hold one character per cell, without an empty cell before a filled one.')
  }
  const characters = codeOf(cells)
  return ok(createState(length, characters, characters.length))
}

export function applyPinInputEvent(
  state: PinInputState, event: PinInputEvent, policies: PinInputPolicies = {},
): Result<PinInputUpdate> {
  if (!isPinInputState(state)) {
    return fail('transition-rejection', 'invalid-pin-input-state', 'Pin input state must hold a code without a gap and a current cell.')
  }
  const { values: { length }, current, inserting } = state, characters = codeOf(state.values), end = characters.length
  if (event === 'next') return move(state, current < end ? Math.min(current + 1, length - 1) : current)
  if (event === 'previous') return move(state, current > end ? end : Math.max(0, current - 1))
  if (event === 'backspace' || event === 'delete') {
    const index = Math.min(current, end) - (event === 'backspace' && (inserting || current >= end) ? 1 : 0)
    if (index < 0 || index === end) return createMachineUpdate<PinInputState, PinInputCommand>(state)
    characters.splice(index, 1)
    return edit(state, createState(length, characters, index, true), policies)
  }
  if (event?.type === 'focus') {
    return Number.isSafeInteger(event.index)
      ? move(state, Math.max(0, Math.min(event.index, length - 1)))
      : fail('transition-rejection', 'invalid-pin-input-index', 'Pin input focus index must be a safe integer.')
  }
  return event?.type === 'input' && typeof event.value === 'string'
    ? write(state, event.value, policies)
    : fail('transition-rejection', 'invalid-pin-input-event', 'Pin input event is not recognized.')
}

export function createPinInputController<Input, Effect>(
  options: PinInputControllerOptions,
  host: ControlHost<Input, PinInputEvent, PinInputCommand, Effect, PinInputState>,
): Result<PinInputController<Input, Effect>> {
  const { value: owned, defaultValue = '' } = options, controlled = owned !== undefined
  // A code that the owner has not answered, with the state before it, which comes back with the text before it.
  let asked: { readonly before: PinInputState; readonly after: PinInputState } | null = null
  const created = createConfiguredController<
    PinInputConfiguration, PinInputSetup, PinInputState, PinInputEvent, PinInputCommand, Input, Effect, PinInputControlledValues
  >({
    name: 'pin input',
    prepare: ({ length, policies = {} }) => {
      const checked = checkLength(length)
      return checked.ok ? ok({ length, policies }) : checked
    },
    create: ({ length }) => {
      const characters = takeCharacters(owned ?? defaultValue, length)
      return ok(createState(length, characters, characters.length))
    },
    values: {
      value: { controlled, read: textOf, notify: (next) => { options.onValueChange?.(next) }, yields: true },
    },
    intent: pinInputIntent,
    apply: ({ policies }, state, event) => applyPinInputEvent(state, event, policies),
    report: (command) => { if (command.type === 'complete') options.onComplete?.(command.value) },
    reconcile: ({ length }, previous, proposed) => {
      if (!controlled || proposed === previous) return ok(proposed)
      asked = textOf(proposed) === textOf(previous) ? null : { before: previous, after: proposed }
      return ok(asked === null ? proposed : createState(length, codeOf(previous.values), proposed.current, proposed.inserting))
    },
    synchronize: ({ length }, state, { value }) => {
      const refused = asked !== null && value === textOf(asked.before)
      const from = asked === null ? state : refused ? asked.before : asked.after
      // An owner may still answer later, with the code that was typed.
      if (!refused) asked = null
      const end = codeOf(from.values).length, characters = takeCharacters(value ?? textOf(state), length)
      const kept = characters.length === end && from.current < length ? from.current
        // The end of a text goes along with it, as the caret of a text field does when its value is set.
        : from.current >= end ? characters.length : Math.min(from.current, characters.length)
      const next = createState(length, characters, kept, from.inserting)
      return createMachineUpdate<PinInputState, PinInputCommand>(isSameState(state, next) ? state : next, focusCommands(state, next))
    },
  }, options, host)
  return created.ok ? ok(created.value.controller) : created
}

/** Moving to another cell changes nothing, so a read-only pin input allows it. */
function pinInputIntent(event: PinInputEvent): InteractionIntent {
  return event === 'next' || event === 'previous' || (typeof event === 'object' && event?.type === 'focus') ? 'navigate' : 'mutate'
}

function write(state: PinInputState, text: string, policies: PinInputPolicies): Result<PinInputUpdate> {
  const typed = Array.from(text).filter((character) => !WHITE_SPACE.test(character))
  const grouped = typed.filter((character) => !DASH.test(character))
  const whole = policies.accept === undefined || grouped.length === typed.length ? null : place(state, typed, policies)
  return whole?.ok === true ? whole : place(state, grouped, policies)
}

function place(state: PinInputState, typed: readonly string[], policies: PinInputPolicies): Result<PinInputUpdate> {
  const { values: { length }, current, inserting } = state
  if (typed.length === 0) return refuse()
  let characters = codeOf(state.values), at = Math.min(current, characters.length)
  if (typed.length >= length) {
    characters = typed.slice(0, length)
    at = length
  } else {
    for (const character of typed.slice(0, length - at)) {
      characters.splice(at, inserting && characters.length < length ? 0 : 1, character)
      at += 1
    }
  }
  return edit(state, createState(length, characters, at, inserting), policies, characters.length === length)
}

/** Takes the next state, unless a character that is new in its cell may not stand there. */
function edit(state: PinInputState, next: PinInputState, { accept }: PinInputPolicies, complete = false): Result<PinInputUpdate> {
  if (accept !== undefined && next.values.some((value, index) => value !== '' && value !== state.values[index] && accept(value, index) === false)) {
    return refuse()
  }
  return createMachineUpdate(isSameState(state, next) ? state : next, [
    ...focusCommands(state, next),
    ...(complete ? [{ type: 'complete', value: textOf(next) } as const] : []),
  ])
}

function move(state: PinInputState, index: number): Result<PinInputUpdate> {
  if (index === state.current) return createMachineUpdate<PinInputState, PinInputCommand>(state)
  return createMachineUpdate(Object.freeze({ values: state.values, current: index, inserting: false }), [{ type: 'focus-cell', index }])
}

function refuse(): Result<never> {
  return fail('transition-rejection', 'pin-input-value-rejected', 'Every character of a pin input must be permitted in its cell.')
}

function focusCommands(state: PinInputState, { current }: PinInputState): readonly PinInputCommand[] {
  return current === state.current ? [] : [{ type: 'focus-cell', index: current }]
}

function createState(length: number, characters: readonly string[], current: number, inserting = false): PinInputState {
  return Object.freeze({
    values: freezeArray(Array.from({ length }, (_, index) => characters[index] ?? '')),
    current: Math.min(current, length - 1),
    // A full code has no room for another character, and at the end of a text nothing follows it.
    inserting: inserting && characters.length < length && current < characters.length,
  })
}

function codeOf(values: readonly string[]): string[] {
  const end = values.indexOf('')
  return values.slice(0, end < 0 ? values.length : end)
}

function textOf({ values }: PinInputState): string { return values.join('') }

function takeCharacters(text: string, count: number): string[] {
  const characters: string[] = []
  for (const character of text) {
    if (characters.length === count) break
    characters.push(character)
  }
  return characters
}

function isSameState(left: PinInputState, right: PinInputState): boolean {
  return left.current === right.current && left.inserting === right.inserting
    && left.values.length === right.values.length && left.values.every((value, index) => value === right.values[index])
}

function checkLength(length: unknown): Result<number> {
  return Number.isSafeInteger(length) && (length as number) >= 1 && (length as number) <= MAX_LENGTH
    ? ok(length as number)
    : fail('construction', 'invalid-pin-input-length', `Pin input length must be an integer from 1 to ${MAX_LENGTH}.`, { length: length as number })
}

/** Whether each value is one character or empty, and none is empty before a filled one. */
function isCode(values: readonly unknown[]): values is readonly string[] {
  return values.every((value, index) => typeof value === 'string'
    && (value === '' || (value.length <= 2 && Array.from(value).length === 1 && values[index - 1] !== '')))
}

function isPinInputState(state: PinInputState): boolean {
  const { values, current, inserting } = (state ?? {}) as Partial<PinInputState>
  return Array.isArray(values) && checkLength(values.length).ok && isCode(values)
    && Number.isSafeInteger(current) && (current as number) >= 0 && (current as number) < values.length
    && typeof inserting === 'boolean' && (!inserting || (values.at(-1) === '' && values[current as number] !== ''))
}
