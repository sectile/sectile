/** Two inputs that hold the start and the end of one range. */
import { ControllerView } from '@sectile/core/adapter-runtime'
import type { InteractionState, InteractionStateInput } from '@sectile/core/interaction'
import type { RevisionResult, RevisionSnapshot } from '@sectile/core/revision'
import type { TextEditingState, TextEvent } from '@sectile/core/text'
import type { TemporalErrorCode } from '@sectile/temporal'
import type { DateFieldGranularity } from '@sectile/temporal/date-field'
import { unsupportedKey, type KeyboardInput } from '../../interaction/keyboard.js'
import { startConnection } from '../../internal/connection-listeners.js'
import { withPageConfiguration, type PageConfiguration, type PageConfigured } from '../../internal/page-configuration.js'
import { settleDraftOnBlur } from '../../text/draft-settlement.js'
import type { DraftPreparation, DraftSettlement, SubmittedDraft } from '../../text/draft-submission.js'
import { draftIssue, type DraftMessageOptions } from '../../text/draft-validity.js'
import { publishFieldStep, type FieldInputOptions } from '../../text/field-input.js'
import type { InputKind } from './input-kinds.js'
import {
  DOMSegmentInput,
  getSegmentInputAttributes,
  readSegmentText,
  rulesOf,
  toSegmentKeyEvent,
  type SegmentEvent,
  type SegmentInputConfiguration,
  type SegmentInputController,
  type SegmentState,
  type SegmentTextReader,
} from './segment-input.js'
import type { DOMTemporalResult } from './temporal.result.js'

export type RangeEndpoint = 'start' | 'end'

/** What the page knows of a range field beside its rules. */
export interface RangeFieldPageConfiguration {
  /** Takes the place of `required` in the policies. */
  readonly required?: boolean
  readonly startLabel?: string
  readonly endLabel?: string
}

interface RangeInputConfiguration<Value, Format> extends InteractionStateInput, RangeFieldPageConfiguration {
  readonly format?: Format
  readonly granularity?: DateFieldGranularity
  readonly policies?: { readonly min?: Value; readonly max?: Value; readonly required?: boolean }
}

interface RangeInputState<Value> {
  readonly value: { readonly start: Value; readonly end: Value } | null
  readonly start: SegmentState<Value>
  readonly end: SegmentState<Value>
  readonly active: RangeEndpoint
}

type RangeInputEvent<Value> =
  | { readonly type: 'field'; readonly endpoint: RangeEndpoint; readonly event: SegmentEvent<Value> | { readonly type: 'text'; readonly event: TextEvent } }
  | { readonly type: 'focus'; readonly endpoint: RangeEndpoint }
  | 'commit'
  | 'cancel'

interface RangeInputCommand { readonly type: 'focus-endpoint'; readonly endpoint: RangeEndpoint }

/** The control behind the two inputs. */
export interface RangeInputController<Value, Format> {
  readonly configuration: RangeInputConfiguration<Value, Format>
  readonly fields: Readonly<Record<RangeEndpoint, SegmentTextReader<Value>>>
  configure(configuration: object, values?: object): DOMTemporalResult<unknown>
  follow(listener: () => void): () => void
  getInteraction(): InteractionState
  getSnapshot(): RevisionSnapshot<RangeInputState<Value>>
  getSubmittedText(endpoint: RangeEndpoint): string
  handleEvent(event: RangeInputEvent<Value>): RevisionResult<unknown, RangeInputCommand, TemporalErrorCode>
  preview(event: RangeInputEvent<Value>): DOMTemporalResult<unknown>
  syncControlledValues(values: object): DOMTemporalResult<unknown>
}

export interface RangeInputOptions<Controller> extends DraftMessageOptions {
  readonly controller: Controller
  /** An end without an input is chosen in another way, as in the calendar of a picker. */
  readonly startInput?: HTMLInputElement | undefined
  readonly endInput?: HTMLInputElement | undefined
  /** Lets a person only read an input, while the range can still change in another way, as in the calendar of a picker. */
  readonly startReadOnly?: boolean
  readonly endReadOnly?: boolean
  readonly onUpdate?: (() => void) | undefined
}

/** What a range field is given besides its rules and its values. It has an input for each end. */
export interface RangeFieldPageOptions extends DraftMessageOptions {
  readonly startInput: HTMLInputElement
  readonly endInput: HTMLInputElement
  readonly onUpdate?: () => void
}

/** What the owner of a range field can hand over. */
export interface RangeInputValues<Value> {
  readonly value?: { readonly start: Value; readonly end: Value } | null
  readonly startInputState?: TextEditingState
  readonly endInputState?: TextEditingState
  /** The ends of a range that is not complete. */
  readonly startValue?: Value | null
  readonly endValue?: Value | null
}

export interface RangeInputConnection<Value, State, Event, Configuration> {
  getSnapshot(): RevisionSnapshot<State>
  getValue(): { readonly start: Value; readonly end: Value } | null
  /** What a form reads for an end now: its value in ISO 8601, or a text that stands for none as it is. */
  getSubmittedText(endpoint: RangeEndpoint): string
  syncControlledValues(values: RangeInputValues<Value>): DOMTemporalResult<RevisionSnapshot<State>>
  /** Puts other rules and names in the place of the old ones. A typed text stays while it can be edited. */
  configure(configuration: Configuration, values?: RangeInputValues<Value>): DOMTemporalResult<RevisionSnapshot<State>>
  handleEvent(event: Event): boolean
  /** Commits typed texts and waits while the owner of a controlled range answers. False: the field refused a text, or one end is empty. */
  prepareSubmission(): DraftPreparation
  /** Focuses the end that a person was in last. */
  focusCurrent(options?: FocusOptions): void
  /** Shows the state again after something else wrote to an input. */
  refresh(): void
  disconnect(): void
}

const ENDPOINTS = ['start', 'end'] as const

/** Adds what a page knows of a range field to the field, and what a form reads of it. */
export function createPageRangeField<
  Value, Format, Options extends Configuration, Configuration extends RangeInputConfiguration<Value, Format>, Values,
  State extends RangeInputState<Value>, Portable extends PortableRangeField<Value, Configuration, Values, State>,
>(
  kind: InputKind<Value, Format>,
  options: Options & Configuration,
  create: (options: Options, host: {
    readonly toEvent: (input: KeyboardInput, state: { readonly active: RangeEndpoint }) => { readonly type: 'field'; readonly endpoint: RangeEndpoint; readonly event: 'increment-segment' | 'decrement-segment' | 'commit' | 'cancel' } | null
    readonly toEffect: (command: RangeInputCommand) => RangeInputCommand
    readonly unsupported: typeof unsupportedKey
  }) => DOMTemporalResult<Portable & PortableRangeField<Value, Configuration, Values, State>>,
): DOMTemporalResult<
  Omit<Portable, 'configure'> & PageConfigured<Configuration, Values, RevisionSnapshot<State>, TemporalErrorCode>
  & { getSubmittedText(endpoint: RangeEndpoint): string }
> {
  const page: PageConfiguration<Configuration> = { current: options }
  const created = create(rulesOf(options), {
    toEvent: (input, { active: endpoint }) => {
      const event = toSegmentKeyEvent(input)
      return event === null ? null : { type: 'field', endpoint, event }
    },
    toEffect: (command) => command,
    unsupported: unsupportedKey,
  })
  if (!created.ok) return created
  const { value: controller } = created
  return { ok: true, value: withPageConfiguration({
    ...controller,
    configure: (next: Configuration, values?: Values) => controller.configure(rulesOf(next), values),
    getSubmittedText: (endpoint: RangeEndpoint) => readEndText(kind, controller, page.current)(endpoint),
  }, page) }
}

/** A range field without a screen, as Temporal has it. */
interface PortableRangeField<Value, Configuration, Values, State> {
  readonly fields: Readonly<Record<RangeEndpoint, SegmentTextReader<Value>>>
  configure(configuration: Configuration, values?: Values): DOMTemporalResult<RevisionSnapshot<State>>
  getSnapshot(): RevisionSnapshot<State>
}

/** How a form reads the ends of a range field. */
export function readEndText<Value, Format>(
  kind: InputKind<Value, Format>,
  controller: { readonly fields: Readonly<Record<RangeEndpoint, SegmentTextReader<Value>>>; getSnapshot(): RevisionSnapshot<RangeInputState<Value>> },
  configuration: { readonly granularity?: DateFieldGranularity },
): (endpoint: RangeEndpoint) => string {
  return (endpoint) => readSegmentText(kind, {
    readDraft: controller.fields[endpoint].readDraft,
    getSnapshot: () => endSnapshot(controller.getSnapshot(), endpoint),
  }, configuration)
}

/** What the input of an end says beside its text. States that do not apply are left out. */
export function getRangeInputAttributes<Value, Format>(
  kind: InputKind<Value, Format>,
  controller: { getInteraction(): InteractionState; readonly configuration: RangeInputConfiguration<Value, Format> },
  endpoint: RangeEndpoint,
): Readonly<Record<string, string | undefined>> {
  return getSegmentInputAttributes(kind, {
    getInteraction: controller.getInteraction, configuration: endConfiguration<Value, Format>(controller.configuration, endpoint),
  })
}

function endSnapshot<Value>({ revision, state }: RevisionSnapshot<RangeInputState<Value>>, endpoint: RangeEndpoint): RevisionSnapshot<SegmentState<Value>> {
  return { revision, state: state[endpoint] }
}

function endConfiguration<Value, Format>(
  { startLabel, endLabel, ...configuration }: RangeInputConfiguration<Value, Format>, endpoint: RangeEndpoint,
): SegmentInputConfiguration<Value, Format> {
  const label = endpoint === 'start' ? startLabel : endLabel
  return label === undefined ? configuration : { ...configuration, label }
}

/** One end, as the control of a field with one value. */
function controllerOfEnd<Value, Format>(controller: RangeInputController<Value, Format>, endpoint: RangeEndpoint): SegmentInputController<Value, Format> {
  return {
    ...controller.fields[endpoint],
    get configuration() { return endConfiguration<Value, Format>(controller.configuration, endpoint) },
    configure: controller.configure,
    follow: controller.follow,
    getInteraction: controller.getInteraction,
    getSnapshot: () => endSnapshot(controller.getSnapshot(), endpoint),
    getSubmittedText: () => controller.getSubmittedText(endpoint),
    handleEvent: (event) => controller.handleEvent({ type: 'field', endpoint, event }),
    preview: (event) => controller.preview({ type: 'field', endpoint, event }),
    syncControlledValues: controller.syncControlledValues,
  }
}

/** What an end needs of the range that it belongs to. */
interface RangeOfEnd {
  readonly submitted: SubmittedDraft
  other(): Pick<RangeEnd<unknown, unknown>, 'hasDraft' | 'input'> | undefined
  /** A person has come to this end. */
  enter(): void
  /** Runs an event of both ends. */
  handleEvent(event: 'commit' | 'cancel'): boolean
}

class RangeEnd<Value, Format> extends DOMSegmentInput<Value, Format, SegmentInputController<Value, Format>> {
  readonly #range: RangeOfEnd
  /** The text was refused only because it lies on the wrong side of the other end. */
  #reversed = false

  public constructor(kind: InputKind<Value, Format>, options: FieldInputOptions<SegmentInputController<Value, Format>>, view: ControllerView, range: RangeOfEnd) {
    super(kind, options, view)
    this.#range = range
    this.listeners.add(options.input, 'focus', () => { range.enter() })
    this.connect()
  }

  public override report(result: Parameters<DOMSegmentInput<Value, Format, SegmentInputController<Value, Format>>['report']>[0]): void {
    this.#reversed = result?.ok === false && draftIssue(result.error?.code ?? '') === 'reversed'
    super.report(result)
  }

  /** Two typed texts are taken together. */
  protected override commit(): boolean {
    return this.#range.other()?.hasDraft() === true ? this.#range.handleEvent('commit') : super.commit()
  }

  protected override leave({ relatedTarget }: FocusEvent): void {
    const other = this.#range.other()
    if (relatedTarget !== other?.input) {
      if (this.hasDraft() || other?.hasDraft() === true) settleDraftOnBlur(() => this.commit(), () => this.#range.handleEvent('cancel'))
    // Whoever types a later range starts with its start, which lies behind the old end until the new one is typed too.
    } else if (this.hasDraft() && !this.commit() && !this.#reversed) this.handleEvent('cancel')
  }

  /** Both inputs lead to one submission. Each keeps its own copy, because the two can belong to different forms. */
  protected override submits(): SubmittedDraft { return { ...this.#range.submitted } }
}

export class DOMRangeField<Value, Format, Controller extends RangeInputController<Value, Format>> {
  readonly #kind: InputKind<Value, Format>
  readonly #controller: Controller
  readonly #view: ControllerView
  readonly #ends: Partial<Record<RangeEndpoint, RangeEnd<Value, Format>>> = {}
  /** The ends that have an input. */
  readonly #shown: RangeEnd<Value, Format>[] = []
  #active = true

  public constructor(kind: InputKind<Value, Format>, {
    controller, startInput, endInput, startReadOnly = false, endReadOnly = false, message, onUpdate,
  }: RangeInputOptions<Controller>) {
    this.#kind = kind
    this.#controller = controller
    this.#view = new ControllerView(controller, () => { this.refresh() }, onUpdate)
    const inputs = [startInput, endInput].filter((input) => input !== undefined)
    const submitted: SubmittedDraft = {
      inputs: () => inputs,
      settle: () => this.#settle(),
      committedText: () => ENDPOINTS.map((endpoint) => this.#hold(endpoint)).join('/'),
    }
    const connect = (endpoint: RangeEndpoint, input: HTMLInputElement | undefined, readOnly: boolean): void => {
      if (input === undefined) return
      const end = new RangeEnd(kind, { controller: controllerOfEnd(controller, endpoint), input, readOnly, message }, this.#view, {
        submitted,
        other: () => this.#ends[endpoint === 'start' ? 'end' : 'start'],
        enter: () => { if (controller.getSnapshot().state.active !== endpoint) this.handleEvent({ type: 'focus', endpoint }) },
        handleEvent: (event) => this.handleEvent(event),
      })
      this.#ends[endpoint] = end
      this.#shown.push(end)
    }
    startConnection(() => {
      connect('start', startInput, startReadOnly)
      connect('end', endInput, endReadOnly)
    }, () => { this.disconnect() })
  }

  public getSnapshot(): ReturnType<Controller['getSnapshot']> { return this.#controller.getSnapshot() as ReturnType<Controller['getSnapshot']> }
  public getValue(): RangeInputState<Value>['value'] { return this.#controller.getSnapshot().state.value }
  public getSubmittedText(endpoint: RangeEndpoint): string { return this.#controller.getSubmittedText(endpoint) }

  public syncControlledValues(values: RangeInputValues<Value>): ReturnType<Controller['syncControlledValues']> {
    return this.#publish(() => this.#controller.syncControlledValues({ ...values, ...this.#current?.caret() })) as ReturnType<Controller['syncControlledValues']>
  }

  public configure(configuration: Controller['configuration'], values?: RangeInputValues<Value>): ReturnType<Controller['configure']> {
    return this.#publish(() => {
      const result = this.#controller.configure(configuration, { ...values, ...this.#current?.caret() })
      if (result.ok) this.#reviewReports()
      return result
    }) as ReturnType<Controller['configure']>
  }

  public handleEvent(event: RangeInputEvent<Value>): boolean {
    if (!this.#active) return false
    const end = typeof event === 'object' && event?.type === 'field' ? this.#ends[event.endpoint] : undefined
    if (end !== undefined) return end.handleEvent((event as { readonly event: SegmentEvent<Value> }).event)
    const result = this.#publish(() => {
      const outcome = this.#controller.handleEvent(event)
      if (outcome.ok) { if (event === 'commit' || event === 'cancel') this.#withdrawReports() }
      else if (event === 'commit') this.#shownFor(outcome.error.details?.['endpoint'] as RangeEndpoint | undefined)?.report(outcome)
      return outcome
    }, event === 'commit')
    if (result.ok) for (const { endpoint } of result.commands) this.#ends[endpoint]?.focusCurrent()
    return result.ok
  }

  public prepareSubmission(): DraftPreparation { return this.#shown[0]?.prepareSubmission() ?? true }
  public focusCurrent(options?: FocusOptions): void { this.#current?.focusCurrent(options) }

  public refresh(): void {
    if (!this.#active) return
    for (const end of this.#shown) end.refresh()
    // One end alone is reported at the empty one, until it is filled or the other one is emptied too.
    if (this.#isBlank('start') !== this.#isBlank('end')) return
    for (const endpoint of ENDPOINTS) if (this.#controller.fields[endpoint].readDraft() === null) this.#ends[endpoint]?.withdrawReport()
  }

  public disconnect(): void {
    if (!this.#active) return
    this.#active = false
    this.#view.disconnect()
    for (const end of this.#shown) end.disconnect()
  }

  /** The end that a person was in last. */
  get #current(): RangeEnd<Value, Format> | undefined { return this.#shownFor() }

  /** The input of an end, or the only one that there is. */
  #shownFor(endpoint: RangeEndpoint = this.#controller.getSnapshot().state.active): RangeEnd<Value, Format> | undefined {
    return this.#ends[endpoint] ?? this.#shown[0]
  }

  #isBlank(endpoint: RangeEndpoint): boolean { return this.#controller.getSnapshot().state[endpoint].inputState.snapshot.text.trim() === '' }

  /** What the control holds for an end, as a form reads it. */
  #hold(endpoint: RangeEndpoint): string {
    const { value } = this.#controller.getSnapshot().state[endpoint]
    return value === null ? '' : this.#kind.write(value, undefined, this.#controller.configuration.granularity)
  }

  #withdrawReports(): void { for (const end of this.#shown) end.withdrawReport() }

  /** Judges the reported texts by other rules. A text that stands for no value is reported at its own end. */
  #reviewReports(): void {
    if (!this.#shown.some(({ isReported }) => isReported)) return
    const controller = this.#controller, refused = controller.preview('commit')
    const { disabled, readOnly } = controller.getInteraction()
    const alone = !disabled && !readOnly && this.#isBlank('start') !== this.#isBlank('end')
    for (const endpoint of ENDPOINTS) {
      const end = this.#ends[endpoint], draft = controller.fields[endpoint].readDraft()
      // An end that is still missing is reported by a submission, and no rule fills it.
      if (end?.isReported !== true || (alone && this.#isBlank(endpoint))) continue
      end.reviewReport(draft?.ok === false ? draft
        : !refused.ok && this.#shownFor(refused.error.details?.['endpoint'] as RangeEndpoint | undefined) === end ? refused : undefined)
    }
  }

  /** Commits what is typed for a submission. One end alone is no range. */
  #settle(): DraftSettlement {
    const { disabled, readOnly } = this.#controller.getInteraction()
    if (disabled || readOnly || this.#shown.every(({ input }) => input.name === '')) return 'settled'
    if (this.#shown.some(({ isComposing }) => isComposing)) return 'refused'
    if (ENDPOINTS.some((endpoint) => this.#controller.fields[endpoint].readDraft() !== null)) {
      const typed = ENDPOINTS.map((endpoint) => this.getSubmittedText(endpoint))
      if (!this.handleEvent('commit')) return 'refused'
      if (ENDPOINTS.some((endpoint, index) => this.#hold(endpoint) !== typed[index])) return 'unanswered'
    }
    const empty = ENDPOINTS.filter((endpoint) => this.#hold(endpoint) === '')
    if (empty.length !== 1) return 'settled'
    this.#shownFor(empty[0])?.report({ ok: false, error: { code: 'missing', message: 'Both ends of the range are required.' } })
    return 'refused'
  }

  #publish<Outcome extends { readonly ok: boolean }>(step: () => Outcome, reported = false): Outcome {
    return publishFieldStep(step, { view: this.#view, refresh: () => { this.refresh() }, reported })
  }
}
