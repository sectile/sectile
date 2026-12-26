/** The text fields of a picker, and a picker that is connected to all its elements at once. */
import { attemptAll } from '@sectile/core/adapter-runtime'
import type { Result } from '@sectile/core/result'
import type { RevisionSnapshot } from '@sectile/core/revision'
import { startConnection } from '../../internal/connection-listeners.js'
import { prepareInputs, type DraftPreparation } from '../../text/draft-submission.js'
import type { CalendarGridController, CalendarGridEvent } from './calendar-grid.js'
import type { InputKind } from './input-kinds.js'
import { connectPickerPopup, type PickerConnectionOptions } from './picker-popup.js'
import { readSegmentText, type SegmentInputConfiguration, type SegmentState } from './segment-input.js'
import type { DOMTemporalResult } from './temporal.result.js'

/** A text field of a picker, as Temporal has it. */
interface PortableField<Value> {
  readonly configuration: object
  getSnapshot(): RevisionSnapshot<SegmentState<Value>>
  readDraft(): DOMTemporalResult<Value | null> | null
}

interface FromPicker {
  configure(): Result<never>
  syncControlledValues(): Result<never>
}

/** A field that a page can connect like one of its own. A change of its rules or its value is refused, for they belong to the picker. */
type PageField<Field, Extra> = Omit<Field, 'configuration'> & FromPicker & Extra & { readonly configuration: Field extends { readonly configuration: infer Rules } ? Rules : never }

const refuse = (): Result<never> => ({ ok: false, error: {
  class: 'construction', code: 'controlled-shape-mismatch', message: 'The field of a picker has the rules and the value of the picker.',
} })

/** Gives a field of a picker what a page needs of every field. */
export function toPageField<Field extends { readonly configuration: object }, Extra extends object>(
  field: Field, extra: Extra, configuration: (rules: Field['configuration']) => Field['configuration'] = (rules) => rules,
): PageField<Field, Extra> {
  return Object.freeze(Object.defineProperties({ configure: refuse, syncControlledValues: refuse }, {
    ...Object.getOwnPropertyDescriptors(field),
    ...Object.getOwnPropertyDescriptors(extra),
    configuration: { enumerable: true, get: () => configuration(field.configuration) },
  })) as PageField<Field, Extra>
}

/**
 * Gives a field with one text what a page needs of it. `label` reads the name of the picker. A part that `belongs` to no
 * value yet, such as the time of a day that is still to be picked, is submitted empty.
 */
export function toPageSegment<Value, Format, Field extends PortableField<Value>>(
  kind: InputKind<Value, Format>, field: Field & PortableField<Value>,
  { label = () => undefined, belongs = () => true }: { readonly label?: () => string | undefined; readonly belongs?: () => boolean } = {},
): PageField<Field, { getSubmittedText(): string }> {
  return toPageField<Field, { getSubmittedText(): string }>(field, {
    getSubmittedText: () => belongs() || field.readDraft() !== null
      ? readSegmentText(kind, field, field.configuration as SegmentInputConfiguration<Value, Format>) : '',
  }, (rules) => {
    const name = label()
    return name === undefined ? rules : { ...rules, label: name }
  })
}

/** Creates each field when somebody first asks for it. A page shows only some of them. */
export function lazyFields<Fields extends object>(create: { readonly [Name in keyof Fields]: () => Fields[Name] }): Fields {
  const fields = {}
  for (const [name, start] of Object.entries<() => unknown>(create)) {
    let field: unknown
    Object.defineProperty(fields, name, { enumerable: true, get: () => field ??= start() })
  }
  return Object.freeze(fields) as Fields
}

/** What a picker needs of the connection of a field. */
export interface PickerPart {
  refresh(): void
  disconnect(): void
}

/** What a picker that is connected to all its elements at once has beside its popup. */
export interface PickerSubmission {
  /** Commits typed texts and waits while the owner of a controlled value answers. False: a field refused its text. */
  prepareSubmission(): DraftPreparation
}

/** Connects a picker to the elements of its popup, and then its fields to the inputs that there are. */
export function connectWholePicker<Event extends CalendarGridEvent, Controller extends CalendarGridController>(
  options: PickerConnectionOptions<Controller>,
  { inputs, connect }: {
    /** In the order in which their texts are settled. */
    readonly inputs: readonly (HTMLInputElement | undefined)[]
    readonly connect: readonly (() => PickerPart | undefined)[]
  },
): ReturnType<typeof connectPickerPopup<Event, Controller>> & PickerSubmission {
  const picker = connectPickerPopup<Event, Controller>(options), parts: PickerPart[] = []
  const refresh = (): void => { refreshPopup(); for (const part of parts) part.refresh() }
  const refreshPopup = picker.refresh.bind(picker), disconnectPopup = picker.disconnect.bind(picker)
  const disconnect = (): void => {
    attemptAll((attempt) => {
      attempt(disconnectPopup)
      for (const part of parts) attempt(() => { part.disconnect() })
    })
  }
  startConnection(() => {
    for (const start of connect) {
      const part = start()
      if (part !== undefined) parts.push(part)
    }
  }, disconnect)
  return Object.assign(picker, { refresh, disconnect, prepareSubmission: () => prepareInputs(inputs) })
}
