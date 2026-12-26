/** The input of a date or a time. Its text has parts, and a digit that is typed takes the place of the ones at the caret. */
import type { ControllerView } from '@sectile/core/adapter-runtime'
import type { InteractionState, InteractionStateInput } from '@sectile/core/interaction'
import type { RevisionSnapshot } from '@sectile/core/revision'
import type { TextEvent } from '@sectile/core/text'
import type { TemporalErrorCode } from '@sectile/temporal'
import type { DateFieldGranularity } from '@sectile/temporal/date-field'
import { printableKey, takesKey, unsupportedKey, type KeyboardInput } from '../../interaction/keyboard.js'
import { withPageConfiguration, withRequiredPolicy, type PageConfiguration, type PageConfigured } from '../../internal/page-configuration.js'
import { draftDetails, type FormControlIssueDetails } from '../../text/draft-validity.js'
import {
  DOMFieldInput,
  readSubmittedText,
  toFieldKeyEvent,
  type FieldInputController,
  type FieldInputOptions,
  type FieldInputState,
  type FieldTextEvent,
} from '../../text/field-input.js'
import type { InputKind } from './input-kinds.js'
import type { DOMTemporalResult } from './temporal.result.js'

/** What the page knows of a field beside its rules. */
export interface FieldPageConfiguration {
  /** Takes the place of `required` in the policies. */
  readonly required?: boolean
  readonly label?: string
}

export interface NativeFieldConfiguration extends FieldPageConfiguration {
  /** Uses the input that the browser has for this value. Its text is plain, so the format counts for nothing. */
  readonly native?: boolean
}

export interface SegmentInputConfiguration<Value, Format> extends InteractionStateInput, NativeFieldConfiguration {
  readonly format?: Format
  readonly granularity?: DateFieldGranularity
  readonly policies?: { readonly min?: Value; readonly max?: Value; readonly required?: boolean }
}

export type SegmentKeyEvent = 'increment-segment' | 'decrement-segment' | 'commit' | 'cancel'
export type SegmentEvent<Value> = SegmentKeyEvent | { readonly type: 'set-value'; readonly value: Value | null }
export type SegmentState<Value> = FieldInputState & { readonly value: Value | null }

/** What a field knows about its text. */
export interface SegmentTextReader<Value> {
  getValueText(): string
  readDraft(): DOMTemporalResult<Value | null> | null
  getMaximumLength(): number
  readLoosely(text: string): Value | null
  findDigits(text: string, offset: number, key?: string): readonly [start: number, end: number] | null
}

/** The control of a segment input, or the part of one that the input shows. */
export interface SegmentInputController<Value, Format> extends FieldInputController, SegmentTextReader<Value> {
  readonly configuration: SegmentInputConfiguration<Value, Format>
  getSnapshot(): RevisionSnapshot<SegmentState<Value>>
  readDraft(): DOMTemporalResult<Value | null> | null
}

/** What a key means in a field. The input of a browser moves among its parts and changes them itself. */
export function toSegmentKeyEvent(input: KeyboardInput, native = false): SegmentKeyEvent | null {
  const { key, altKey, ctrlKey, metaKey } = input
  if (altKey === true || ctrlKey === true || metaKey === true) return null
  if (key === 'ArrowUp' || key === 'ArrowDown') return native ? null : key === 'ArrowUp' ? 'increment-segment' : 'decrement-segment'
  return toFieldKeyEvent(input)
}

/** What the input of a field says beside its text. States that do not apply are left out. */
export function getSegmentInputAttributes<Value, Format>(
  kind: InputKind<Value, Format>,
  controller: { getInteraction(): InteractionState; readonly configuration: SegmentInputConfiguration<Value, Format> },
): Readonly<Record<string, string | undefined>> {
  const { native = false, format, granularity, label } = controller.configuration, { disabled, readOnly } = controller.getInteraction()
  return Object.freeze({
    type: native ? kind.native : 'text',
    inputmode: native ? undefined : kind.inputMode(format),
    placeholder: native ? undefined : kind.placeholder(format, granularity),
    'aria-disabled': disabled ? 'true' : undefined,
    'aria-readonly': readOnly ? 'true' : undefined,
    ...(label === undefined ? {} : { 'aria-label': label }),
  })
}

/** A field without a screen, as Temporal has it. */
interface PortableField<Value, Configuration, Values, State> {
  configure(configuration: Configuration, values?: Values): DOMTemporalResult<RevisionSnapshot<State>>
  getSnapshot(): RevisionSnapshot<State>
  readDraft(): DOMTemporalResult<Value | null> | null
}

/** Adds what a page knows of a field to the field, and what a form reads of it. */
export function createPageField<
  Value, Format, Options extends Configuration, Configuration extends SegmentInputConfiguration<Value, Format>, Values,
  State extends SegmentState<Value>, Portable extends PortableField<Value, Configuration, Values, State>,
>(
  kind: InputKind<Value, Format>,
  options: Options & Configuration,
  create: (options: Options, host: {
    readonly toEvent: (input: KeyboardInput) => SegmentKeyEvent | null
    readonly unsupported: typeof unsupportedKey
  }) => DOMTemporalResult<Portable & PortableField<Value, Configuration, Values, State>>,
): DOMTemporalResult<
  Omit<Portable, 'configure'> & PageConfigured<Configuration, Values, RevisionSnapshot<State>, TemporalErrorCode> & { getSubmittedText(): string }
> {
  const page: PageConfiguration<Configuration> = { current: options }
  const created = create(rulesOf(options), { toEvent: (input) => toSegmentKeyEvent(input, page.current.native), unsupported: unsupportedKey })
  if (!created.ok) return created
  const { value: controller } = created
  return { ok: true, value: withPageConfiguration({
    ...controller,
    configure: (next: Configuration, values?: Values) => controller.configure(rulesOf(next), values),
    getSubmittedText: () => readSegmentText(kind, controller, page.current),
  }, page) }
}

/** What a form reads for a field: ISO 8601 for a value, also while its text is still being typed. */
export function readSegmentText<Value, Format>(
  kind: InputKind<Value, Format>,
  controller: { getSnapshot(): RevisionSnapshot<SegmentState<Value>>; readDraft(): DOMTemporalResult<Value | null> | null },
  { native = false, granularity }: Pick<SegmentInputConfiguration<Value, Format>, 'native' | 'granularity'>,
): string {
  return readSubmittedText(controller, ({ value }) => value, (value) => kind.write(value, undefined, native ? undefined : granularity))
}

/** The configuration of a field with everything that its rules need where they look for it. */
export function rulesOf<Configuration extends SegmentInputConfiguration<unknown, unknown>>(configuration: Configuration): Configuration {
  const { format: _format, granularity: _granularity, ...plain } = configuration
  return withRequiredPolicy((configuration.native === true ? plain : configuration) as Configuration)
}

/** A text with the selection that it had. */
interface TextPlace {
  readonly text: string
  readonly start: number
  readonly end: number
  readonly direction: 'forward' | 'backward' | 'none'
}

export abstract class DOMSegmentInput<Value, Format, Controller extends SegmentInputController<Value, Format>>
  extends DOMFieldInput<Controller, SegmentEvent<Value>> {
  readonly #kind: InputKind<Value, Format>
  /** Where an edit started. The digits that a key has selected are no part of it, so a refused key leaves no trace. */
  #start: TextPlace | null = null

  protected constructor(kind: InputKind<Value, Format>, options: FieldInputOptions<Controller>, view?: ControllerView) {
    super(options, view)
    this.#kind = kind
    const { input } = options
    this.listeners.add(input, 'beforeinput', (event) => { this.#admit(event as InputEvent) })
    this.listeners.add(input, 'click', (event) => { this.#click(event as MouseEvent) })
    this.listeners.add(input, 'paste', (event) => { this.#paste(event as ClipboardEvent) })
  }

  public getValue(): Value | null { return this.controller.getSnapshot().state.value }

  public override handleEvent(event: SegmentEvent<Value> | FieldTextEvent): boolean {
    // A step changes the part at the caret, which the browser moves without a word.
    if (event === 'increment-segment' || event === 'decrement-segment') this.#tellCaret()
    return super.handleEvent(event)
  }

  protected override toEvent(event: KeyboardEvent): SegmentKeyEvent | null {
    return toSegmentKeyEvent(event, this.controller.configuration.native)
  }

  protected override press(event: KeyboardEvent): void {
    this.#start = null
    super.press(event)
    const key = printableKey(event)
    if (key !== null) this.#selectDigits(key)
  }

  protected override edit(event: TextEvent): boolean {
    if (event.type === 'composition-start') this.#start = placeOf(this.input, this.getText())
    const accepted = super.edit(event)
    if (event.type !== 'replace' && event.type !== 'composition-commit') return accepted
    const start = this.#start
    this.#start = null
    if (!accepted) {
      this.render()
      const text = this.getText()
      if (start?.text === text) this.#restore(start)
      else if (event.text !== undefined) this.#restore({ text, start: event.startCodeUnitOffset, end: event.startCodeUnitOffset, direction: 'none' })
    }
    return accepted
  }

  public hold(): string {
    const value = this.getValue(), { native, granularity } = this.controller.configuration
    return value === null ? '' : this.#kind.write(value, undefined, native === true ? undefined : granularity)
  }

  protected attributes(): Readonly<Record<string, string | undefined>> { return getSegmentInputAttributes(this.#kind, this.controller) }

  /** A hidden input holds what a form reads. */
  protected override shown(): string | null { return this.input.type === 'hidden' ? this.getSubmittedText() : null }

  protected describe(): FormControlIssueDetails {
    const { policies, native, format, granularity } = this.controller.configuration, { write, placeholder } = this.#kind
    return draftDetails(policies, (bound) => write(bound, format, granularity), native === true ? '' : placeholder(format, granularity))
  }

  protected override project(): void {
    const { policies, required = policies?.required } = this.controller.configuration
    this.input.required = required ?? false
  }

  /** Whether a digit that a person types belongs to this field. The input of a browser takes them itself. */
  get #takesDigits(): boolean { return this.isEditable && this.controller.configuration.native !== true }

  #tellCaret(): void {
    const { selection, text } = this.controller.getSnapshot().state.inputState.snapshot, place = placeOf(this.input, text)
    if (place === null || this.isComposing || this.input.value !== text) return
    const { start, end, direction } = place
    if (selection.startCodeUnitOffset === start && selection.endCodeUnitOffset === end) return
    const [anchorCodeUnitOffset, focusCodeUnitOffset] = direction === 'backward' ? [end, start] : [start, end]
    super.handleEvent({ type: 'text', event: { type: 'select', selection: { anchorCodeUnitOffset, focusCodeUnitOffset } } })
  }

  /** Selects the digits at the caret, so that the next one, or `key`, takes their place. */
  #selectDigits(key?: string): void {
    const place = this.#takesDigits ? placeOf(this.input, this.input.value) : null
    if (place === null || place.start !== place.end) return
    const digits = this.controller.findDigits(place.text, place.start, key)
    if (digits === null) return
    if (key !== undefined) this.#start = place
    this.input.setSelectionRange(...digits)
  }

  #click(event: MouseEvent): void {
    if (this.isComposing || event.defaultPrevented || event.detail !== 1 || event.shiftKey || event.altKey || event.ctrlKey || event.metaKey) return
    this.#start = null
    this.#selectDigits()
  }

  /** Refuses a text that is too long before the browser writes it, so that its own undo stays whole. */
  #admit(event: InputEvent): void {
    if (this.isComposing || !takesKey(event) || !this.#takesDigits) return
    const place = placeOf(this.input, this.input.value), { inputType, data } = event
    if (place === null) return
    const { text, start, end } = place, from = inputType === 'insertText' && this.#start?.text === text ? this.#start : place
    this.#start = from
    // A browser leaves out the line breaks of a pasted text, so its length is not known.
    const known = (inputType === 'insertText' || inputType === 'insertFromPaste') && typeof data === 'string' && !/[\r\n]/u.test(data)
    if (!event.cancelable || !known || text.length - (end - start) + data.length <= this.controller.getMaximumLength()) return
    event.preventDefault()
    this.#start = null
    this.#restore(from)
  }

  /** A text that is pasted over the whole one may be written in another usual way, which can be longer than the format. */
  #paste(event: ClipboardEvent): void {
    const { selectionStart, selectionEnd, value: shown } = this.input
    if (this.isComposing || event.defaultPrevented || !this.#takesDigits || selectionStart !== 0 || selectionEnd !== shown.length) return
    const text = event.clipboardData?.getData('text/plain')
    const value = text ? this.controller.readLoosely(text) : null
    if (value !== null && this.handleEvent({ type: 'set-value', value })) event.preventDefault()
  }

  #restore({ text, start, end, direction }: TextPlace): void {
    const { input } = this
    if (this.isActive && input.value === text && (input.selectionStart !== start || input.selectionEnd !== end)) input.setSelectionRange(start, end, direction)
  }
}

/** The input of a field with one value. */
export class DOMSegmentField<Value, Format, Controller extends SegmentInputController<Value, Format>> extends DOMSegmentInput<Value, Format, Controller> {
  public constructor(kind: InputKind<Value, Format>, options: FieldInputOptions<Controller>) {
    super(kind, options)
    this.connect()
  }
}

function placeOf({ selectionStart: start, selectionEnd: end, selectionDirection }: HTMLInputElement, text: string): TextPlace | null {
  return start == null || end == null ? null : { text, start, end, direction: selectionDirection ?? 'none' }
}
