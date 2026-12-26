/** A field for a date, a time or both without a screen. Its owner may hold the value and the text. */
import type { InteractionStateInput } from '@sectile/core/interaction'
import {
  createConfiguredController,
  type ConfiguredController,
  type ConfiguredRuntime,
  type ControlHost,
  type PreviewedController,
} from '@sectile/core/owned-controller'
import {
  normalizeTextEditingState,
  sameTextEditingState,
  TextDraftTracker,
  valueFieldIntent,
  writeTextState,
  type TextEditingState,
  type TextSelectionInput,
} from '@sectile/core/text'
import type { TemporalErrorCode, TemporalResult } from '../error.js'
import {
  changeFieldState,
  digitsAt,
  editField,
  fieldTextTooLong,
  prepareField,
  readDraft,
  rewriteFieldInput,
  sameStyle,
  sameValue,
  standsFor,
  tryCreateFieldState,
  writeFieldValue,
  type FieldDefinition,
  type FieldEvent,
  type FieldPolicies,
  type FieldSetup,
  type FieldState,
  type FieldStyle,
} from './field-transition.js'
import { ok } from './foundation.js'
import { createMachineUpdate } from './machine.js'

/** What a host adds to a field: how it reads its keys. */
export type FieldHost<Input, Event, State> = Pick<ControlHost<Input, Event, never, never, State>, 'toEvent' | 'unsupported'>

export interface FieldControlledValues<Value> {
  readonly value?: Value | null
  readonly inputState?: TextEditingState
}

export interface FieldControllerListeners<Value> {
  readonly defaultValue?: Value | null
  /** What the field shows first. Without it the field shows the value. */
  readonly defaultInputState?: TextEditingState
  readonly onValueChange?: (value: Value | null) => void
  readonly onInputStateChange?: (value: TextEditingState, previousValue: TextEditingState) => void
}

/** What a field knows about its text. */
export interface FieldTextReader<Value> {
  /** The text of the value in the format of the field. */
  getValueText(): string
  /** What the typed text stands for, also when the rules refuse it. Null while the text is that of the value. */
  readDraft(): TemporalResult<Value | null> | null
  /** The most code units that the text may have. */
  getMaximumLength(): number
  /**
   * The value of a text that somebody wrote in another usual way, which may be longer than the field allows. Null for a
   * text in the format of the field, which can be put in as it is, and for one that names no value.
   */
  readLoosely(text: string): Value | null
  /** The digits of a text around an offset that one more digit, or `key`, would take the place of. Null where there are none. */
  findDigits(text: string, offset: number, key?: string): readonly [start: number, end: number] | null
}

export interface FieldController<Value, Configuration, State, Event, Input>
  extends ConfiguredController<Configuration, State, Event, Input, never, FieldControlledValues<Value>, TemporalErrorCode>,
    PreviewedController<State, Event, TemporalErrorCode>, FieldTextReader<Value> {}

export type FieldConfiguration<Value, Part extends string, Style> =
  InteractionStateInput & Style & { readonly policies?: FieldPolicies<Value, NoInfer<Part>> }

type FieldControllerOptions<Value, Part extends string, Style> =
  FieldConfiguration<Value, Part, Style> & FieldControlledValues<Value> & FieldControllerListeners<Value>

/** The setup of a field together with whether a person may edit it, which decides on its draft. */
type EditableSetup<Value, Part extends string, Style extends FieldStyle> = FieldSetup<Value, Part, Style> & { readonly editable: boolean }

/** What a field remembers of its text beside the state. */
export interface FieldTextMemory<Value, Part extends string, Style extends FieldStyle> {
  readonly drafts: TextDraftTracker
  /** The rules that a text under composition is written by, when a format that came later waits for its end. */
  written: FieldSetup<Value, Part, Style> | undefined
}

/** The rules of a field now, and what it remembers of its text. */
export interface FieldTextTerms<Value, Part extends string, Style extends FieldStyle> {
  readonly setup: EditableSetup<Value, Part, Style>
  readonly memory: FieldTextMemory<Value, Part, Style>
}

/** `admit` is what surrounds the field and has a say in its value, such as the picker that it belongs to. */
export function createFieldController<Value, Part extends string, Style extends FieldStyle, Input>(
  field: FieldDefinition<Value, Part, Style>,
  options: FieldControllerOptions<Value, Part, Style>,
  host: FieldHost<Input, FieldEvent<Value>, FieldState<Value> & Style> & { readonly admit?: ((value: Value | null) => TemporalResult<unknown>) | undefined },
): TemporalResult<FieldController<Value, FieldConfiguration<Value, Part, Style>, FieldState<Value> & Style, FieldEvent<Value>, Input>> {
  type State = FieldState<Value> & Style
  type Setup = EditableSetup<Value, Part, Style>
  const { value: ownedValue, defaultValue = null, inputState: ownedInput, defaultInputState } = options, { admit } = host
  const controlled = { value: ownedValue !== undefined, inputState: ownedInput !== undefined }
  const memory: FieldTextMemory<Value, Part, Style> = { drafts: new TextDraftTracker(), written: undefined }
  const created: TemporalResult<ConfiguredRuntime<
    FieldConfiguration<Value, Part, Style>, Setup, State, FieldEvent<Value>, Input, never, FieldControlledValues<Value>, TemporalErrorCode
  >> = createConfiguredController<
    FieldConfiguration<Value, Part, Style>, Setup, State, FieldEvent<Value>, never, Input, never, FieldControlledValues<Value>, TemporalErrorCode
  >({
    name: `${field.kind} field`,
    prepare: (configuration) => {
      const setup = prepareField(field, configuration, configuration.policies ?? {})
      return setup.ok ? ok({ ...setup.value, editable: isEditable(configuration) }) : setup
    },
    create: ({ notation, editable }) => {
      const inputState = editable ? ownedInput ?? defaultInputState : undefined
      return tryCreateFieldState(field, { ...notation.style, value: ownedValue === undefined ? defaultValue : ownedValue, ...(inputState && { inputState }) })
    },
    values: {
      inputState: {
        controlled: controlled.inputState,
        read: ({ inputState }) => inputState,
        same: sameTextEditingState,
        notify: (next, previous) => { options.onInputStateChange?.(next, previous) },
        yields: true,
      },
      value: {
        controlled: controlled.value,
        read: ({ value }) => value as Exclude<Value, undefined> | null,
        same: (left, right) => sameValue<Value>(field, left, right),
        notify: (next) => { options.onValueChange?.(next) },
        // The field shows what a person proposed before the owner has answered.
        writes: (event) => !editsText(event),
      },
    },
    intent: valueFieldIntent,
    // The key that gives up a text belongs to whatever is around the field while there is none.
    refine: (event, state) => event === 'cancel' && created.ok && !hasDraft(created.value.setup(), state) ? null : event,
    apply: (setup, state, event) => {
      const update = editField(setup, state, event)
      if (!update.ok) return update
      if (editsText(event)) {
        const followed = followComposedText({ setup, memory }, update.value.state)
        return followed.ok ? createMachineUpdate(followed.value) : followed
      }
      if (admit === undefined || event === 'cancel') return update
      const admitted = admit(update.value.state.value)
      return admitted.ok ? update : admitted
    },
    reconcile: (setup, previous, proposed) => {
      const kept = changeFieldState(setup, previous, {
        value: controlled.value ? previous.value : proposed.value,
        inputState: controlled.inputState ? previous.inputState : proposed.inputState,
      })
      memory.drafts.accept(hasDraft(setup, proposed), kept.inputState.snapshot.text)
      forgetComposedText(memory, proposed)
      return ok(kept)
    },
    synchronize: (setup, state, { selection, ...values }) => {
      const next = followField(
        { before: created.ok ? created.value.setup() : setup, setup, memory }, state,
        { ...values, ...(controlled.inputState || selection === undefined ? {} : { selection }) },
      )
      if (!next.ok) return next
      memory.drafts.settle()
      forgetComposedText(memory, next.value)
      return createMachineUpdate(next.value)
    },
  }, options, { ...host, toEffect: (command: never) => command })
  if (!created.ok) return created
  const { controller: { search: _search, ...controller }, setup } = created.value
  return ok(Object.freeze({ ...controller, ...createFieldTextReader(setup, () => controller.getSnapshot().state) }))
}

/** Reads the text of a field, or of one end of a range. */
export function createFieldTextReader<Value, Part extends string, Style extends FieldStyle>(
  setup: () => FieldSetup<Value, Part, Style>, state: () => FieldState<Value>,
): FieldTextReader<Value> {
  return {
    getValueText: () => valueText(setup(), state().value),
    readDraft: () => {
      const held = state(), rules = setup()
      if (!hasDraft(rules, held)) return null
      const read = readDraft(rules.notation, held.inputState.snapshot.text)
      return read.ok ? ok(read.value.value) : read
    },
    getMaximumLength: () => setup().notation.maximum,
    readLoosely: (text) => {
      const read = readDraft(setup().notation, text)
      return read.ok && read.value.indent === null ? read.value.value : null
    },
    findDigits: (text, offset, key) => digitsAt(setup().notation, text, { offset, key }),
  }
}

export function isEditable({ disabled, readOnly }: InteractionStateInput): boolean { return disabled !== true && readOnly !== true }

export function hasDraft<Value, Part extends string, Style extends FieldStyle>(
  setup: Pick<FieldSetup<Value, Part, Style>, 'field' | 'notation'>, { value, inputState: { composition, snapshot: { text } } }: FieldState<Value>,
): boolean {
  return composition !== null || !standsFor(setup, text, value)
}

/** The text of a value that the state holds, which its notation can always write. */
function valueText<Value, Part extends string, Style extends FieldStyle>({ notation }: Pick<FieldSetup<Value, Part, Style>, 'notation'>, value: Value | null): string {
  const written = value === null ? ok('') : notation.write(value)
  return written.ok ? written.value : ''
}

/**
 * The state of a field with what its owner holds now, under rules that may be other ones than `before`. What a person is
 * typing stays and follows the format. So does a text that stands for the value already, or the next step would go on
 * from another part. `selection` is where the caret is now.
 */
export function followField<Value, Part extends string, Style extends FieldStyle>(
  { before, setup, memory }: FieldTextTerms<Value, Part, Style> & { readonly before: FieldSetup<Value, Part, Style> },
  state: FieldState<Value> & Style,
  { value: given = state.value, inputState = state.inputState, selection }: FieldControlledValues<Value> & { readonly selection?: TextSelectionInput },
): TemporalResult<FieldState<Value> & Style> {
  const { field, notation, editable } = setup
  const settled = writeFieldValue(setup, given)
  if (!settled.ok) return settled
  const { value, text } = settled.value
  const normalized = normalizeTextEditingState(inputState)
  if (!normalized.ok) return normalized
  const { composition, snapshot: { text: typed } } = normalized.value, held = state.inputState.snapshot.text
  if (typed !== held && typed.length > notation.maximum) return fieldTextTooLong('construction', field.kind, notation.maximum)
  const change = (input: TemporalResult<TextEditingState>): TemporalResult<FieldState<Value> & Style> =>
    input.ok ? ok(changeFieldState(setup, state, { value, inputState: input.value })) : input
  // A text that is being composed belongs to the input method until it is done. Then it follows the format.
  if (editable && composition !== null) {
    if (!sameStyle(before.notation.style, notation.style)) memory.written ??= before
    return change(normalized)
  }
  const input = selection === undefined ? normalized : writeTextState(normalized.value, typed, selection)
  if (!input.ok) return input
  const stands = standsFor(before, typed, state.value)
  const draft = editable && memory.drafts.isDraft(input.value, stands ? typed : valueText(before, state.value))
  if (draft ? sameStyle(before.notation.style, notation.style) || typed !== held : standsFor(setup, typed, value)) return change(input)
  const read = draft || (stands && sameValue(field, state.value, value)) ? readDraft(before.notation, typed) : null
  if (read?.ok === true && read.value.value !== null) {
    const rewritten = rewriteFieldInput(field, { from: before.notation, to: notation }, { value: read.value.value, inputState: input.value })
    if (rewritten.ok) return change(rewritten)
  }
  return change(draft && typed.length <= notation.maximum ? input : writeTextState(input.value, text))
}

/** The state after an edit. A text whose composition it ended follows the format that has come in the meantime. */
export function followComposedText<Value, Part extends string, Style extends FieldStyle>(
  terms: FieldTextTerms<Value, Part, Style>, state: FieldState<Value> & Style,
): TemporalResult<FieldState<Value> & Style> {
  const { written: before } = terms.memory
  return before === undefined || state.inputState.composition !== null ? ok(state) : followField({ ...terms, before }, state, {})
}

/** Without a composition nothing waits for its end. */
export function forgetComposedText<Value, Part extends string, Style extends FieldStyle>(
  memory: FieldTextMemory<Value, Part, Style>, { inputState: { composition } }: FieldState<Value>,
): void {
  if (composition === null) memory.written = undefined
}

/** Whether an event only edits the text and leaves the value alone. */
export function editsText(event: FieldEvent<unknown>): boolean { return typeof event === 'object' && event?.type === 'text' }
