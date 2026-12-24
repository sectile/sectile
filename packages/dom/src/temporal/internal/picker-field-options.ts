import type { TextEditingState } from '@sectile/core/text'
import type { DOMTemporalResult } from './temporal.result.js'
import { tryCreateTimeFieldState, type TimeFieldFormat, type TimeValue } from '@sectile/temporal/time-field'
import { draftIssue, type DraftMessageOptions, type FormControlMessages } from '../../text/draft-validity.js'

/** The bounds a field checks itself, so that its message can name them. The picker decides everything else. */
export function pickerFieldBounds<Value>(policies: { readonly min?: Value; readonly max?: Value } | undefined): { readonly policies?: { readonly min?: Value; readonly max?: Value } } {
  if (policies?.min === undefined && policies?.max === undefined) return {}
  const { min, max } = policies
  return { policies: { ...(min === undefined ? {} : { min }), ...(max === undefined ? {} : { max }) } }
}

/** Carries the reason a picker refused a typed value to the message of the field it was typed into. */
export class PickerFieldRefusal {
  /** The message option of the fields. A field knows only that the picker refused its value. */
  readonly options: DraftMessageOptions
  #code: string | undefined

  constructor(message: FormControlMessages | undefined) {
    this.options = message === undefined ? {} : { message: (issue, details) => {
      const code = this.#code
      this.#code = undefined
      return message(code === undefined ? issue : draftIssue(code), details)
    } }
  }

  /** What a field gets for a refused value. `reason` is the result the picker had for it. */
  because(reason: DOMTemporalResult<unknown>): false {
    this.#code = reason.ok ? undefined : reason.error.code
    return false
  }
}

export function admitPickerTimes<T>(result: DOMTemporalResult<T>, format: TimeFieldFormat | undefined,
  project: (value: T) => readonly TimeValue[],
): DOMTemporalResult<T> {
  if (!result.ok || format === undefined) return result
  for (const time of project(result.value)) {
    const admitted = tryCreateTimeFieldState(time, undefined, format)
    if (!admitted.ok) return admitted
  }
  return result
}

/** A restored editor keeps its format until an explicit presentation replaces it. */
export function preparePickerFieldState<Value, Format, State extends {
  readonly value: Value | null; readonly inputState: TextEditingState; readonly format?: Format | undefined
}>(field: State | undefined, format: Format | undefined,
  create: (value: Value | null, input?: TextEditingState, format?: Format) => DOMTemporalResult<State>,
  reformat: (state: State, format?: Format) => DOMTemporalResult<State>,
  explicit: boolean = format !== undefined,
): DOMTemporalResult<State> {
  const valid = create(field?.value ?? null, field?.inputState, field === undefined ? format : field.format)
  return !valid.ok || field === undefined || !explicit || format === field.format
    ? valid : reformat(valid.value, format)
}

/** Explicit undefined clears presentation; omitted configuration restores the field's format. */
export function pickerFieldFormat<Format>(format: Format | undefined, field: { readonly format?: Format | undefined } | undefined,
  explicit: boolean): { readonly format?: Format } {
  const selected = explicit ? format : field?.format
  return selected === undefined ? {} : { format: selected }
}
