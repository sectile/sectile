import { unwrap } from '../../result.js'
import type { ErrorClass, Result } from '../../shared.js'
import { fail, isWellFormedUTF16, ok } from '../kernel/foundation.js'
import { createMachineUpdate } from '../kernel/machine.js'

export type TextSelectionDirection = 'none' | 'forward' | 'backward'

export interface TextSelectionInput {
  readonly anchorCodeUnitOffset: number
  readonly focusCodeUnitOffset: number
}

export interface TextSelection extends TextSelectionInput {
  readonly startCodeUnitOffset: number
  readonly endCodeUnitOffset: number
  readonly direction: TextSelectionDirection
}

export interface TextSnapshot {
  readonly text: string
  readonly selection: TextSelection
}

export interface TextQueryOptions {
  readonly trigger: string
  readonly maxQueryCodeUnits: number
  readonly allowInline?: boolean
}
export interface TextQuery {
  readonly trigger: string
  readonly query: string
  readonly startCodeUnitOffset: number
  readonly endCodeUnitOffset: number
}

export interface TextComposition {
  readonly baseline: TextSnapshot
  readonly startCodeUnitOffset: number
  readonly endCodeUnitOffset: number
  readonly composingText: string
}

export interface TextEditingState {
  readonly snapshot: TextSnapshot
  readonly composition: TextComposition | null
}

export function sameTextEditingState(
  left: TextEditingState,
  right: TextEditingState,
): boolean {
  if (!sameSnapshot(left.snapshot, right.snapshot)) return false
  if (left.composition === null || right.composition === null) {
    return left.composition === right.composition
  }
  return (
    sameSnapshot(left.composition.baseline, right.composition.baseline) &&
    left.composition.startCodeUnitOffset === right.composition.startCodeUnitOffset &&
    left.composition.endCodeUnitOffset === right.composition.endCodeUnitOffset &&
    left.composition.composingText === right.composition.composingText
  )
}

/** A text that takes the place of a range. The selection counts in the text that results. */
export interface TextReplacement {
  readonly startCodeUnitOffset: number
  readonly endCodeUnitOffset: number
  readonly text: string
  readonly selection: TextSelectionInput
}

/**
 * What happens to a text. The ranges of a composition count in the text before it.
 *
 * `composition-update` without a range composes in the range before. A new one is for an input method that takes more
 * than it started with, such as the word beside the caret. `composition-commit` can bring the text that the input method
 * settled on. It then needs no composition in the state, whose owner may have taken none, and replaces the range.
 */
export type TextEvent =
  | { readonly type: 'select'; readonly selection: TextSelectionInput }
  | ({ readonly type: 'replace' } & TextReplacement)
  | ({ readonly type: 'composition-start' } & TextReplacement)
  | ({ readonly type: 'composition-update' } & Pick<TextReplacement, 'text' | 'selection'> & Partial<TextReplacement>)
  | ({ readonly type: 'composition-commit' } & (TextReplacement | { readonly text?: undefined }))
  | { readonly type: 'composition-cancel' }

export interface TextUpdate {
  readonly state: TextEditingState
  readonly commands: readonly never[]
}

type TextErrorClass = Extract<ErrorClass, 'construction' | 'transition-rejection'>

const canonicalTextStates = new WeakSet<object>()
const textQueryWhitespace = /\s/u

export function isWellFormedPlainText(text: string): boolean {
  return typeof text === 'string' && isWellFormedUTF16(text)
}

export function isTextCodeUnitBoundary(text: string, offset: number): boolean {
  if (!isWellFormedPlainText(text) || !Number.isSafeInteger(offset)) return false
  if (offset < 0 || offset > text.length) return false
  return isKnownTextCodeUnitBoundary(text, offset)
}

export function createTextSnapshot(
  text: string,
  selection: TextSelectionInput,
): TextSnapshot {
  return unwrap(tryCreateTextSnapshot(text, selection))
}

export function tryCreateTextSnapshot(
  text: string,
  selection: TextSelectionInput,
): Result<TextSnapshot> {
  return createSnapshot(text, selection, 'construction')
}

export function createTextEditingState(
  text = '',
  selection: TextSelectionInput = {
    anchorCodeUnitOffset: 0,
    focusCodeUnitOffset: 0,
  },
): TextEditingState {
  return unwrap(tryCreateTextEditingState(text, selection))
}

export function tryCreateTextEditingState(
  text = '',
  selection: TextSelectionInput = {
    anchorCodeUnitOffset: 0,
    focusCodeUnitOffset: 0,
  },
): Result<TextEditingState> {
  const snapshot = createSnapshot(text, selection, 'construction')
  return snapshot.ok ? ok(stateFromSnapshot(snapshot.value)) : snapshot
}

export function normalizeTextEditingState(
  state: TextEditingState,
): Result<TextEditingState> {
  return normalizeEditingState(state, 'construction')
}

/** Project the current token without scanning an already canonical text source. */
export function findTextQuery(state: TextEditingState, options: TextQueryOptions): Result<TextQuery | null> {
  if (!isObject(options)) return fail('construction', 'invalid-text-query-options', 'Text query options must be an object.')
  const { trigger, maxQueryCodeUnits, allowInline = false } = options
  if (typeof trigger !== 'string' || trigger.length === 0 || !isWellFormedPlainText(trigger) || textQueryWhitespace.test(trigger)
    || !Number.isSafeInteger(maxQueryCodeUnits) || maxQueryCodeUnits < 0 || typeof allowInline !== 'boolean') {
    return fail('construction', 'invalid-text-query-options', 'Text queries require a plain nonwhitespace trigger, nonnegative UTF-16 query ceiling and boolean inline policy.')
  }
  const normalized = normalizeEditingState(state, 'construction')
  if (!normalized.ok) return normalized
  const current = normalized.value, { text, selection } = current.snapshot
  if (current.composition !== null || selection.anchorCodeUnitOffset !== selection.focusCodeUnitOffset) return ok(null)
  const end = selection.focusCodeUnitOffset
  let floor = Math.max(0, end - maxQueryCodeUnits - trigger.length)
  if (!isKnownTextCodeUnitBoundary(text, floor)) floor++
  let start = end
  // Copy only bounded characters: a query must not borrow a slice of the full source.
  const units: string[] = []
  while (start > floor) {
    const unit = text.charAt(start - 1)
    if (textQueryWhitespace.test(unit)) break
    units.push(unit); start--
  }
  if (!allowInline && start > 0 && !textQueryWhitespace.test(text.charAt(start - 1))) return ok(null)
  const token = units.reverse().join('')
  const offset = allowInline ? token.lastIndexOf(trigger) : token.startsWith(trigger) ? 0 : -1
  if (offset < 0) return ok(null)
  const query = token.slice(offset + trigger.length)
  if (query.length > maxQueryCodeUnits) return ok(null)
  return ok(Object.freeze({ trigger, query, startCodeUnitOffset: start + offset, endCodeUnitOffset: end }))
}

export function applyTextEvent(
  state: TextEditingState,
  event: TextEvent,
): Result<TextUpdate> {
  const normalized = normalizeEditingState(state, 'transition-rejection')
  if (!normalized.ok) return normalized
  if (!isObject(event) || typeof event.type !== 'string') {
    return fail(
      'transition-rejection',
      'invalid-text-event',
      'Text event must be a supported discriminated event object.',
    )
  }

  let next: Result<TextEditingState>
  switch (event.type) {
    case 'select': {
      const snapshot = createSnapshot(normalized.value.snapshot.text, event.selection, 'transition-rejection', true)
      next = snapshot.ok
        ? ok(sameSnapshot(normalized.value.snapshot, snapshot.value) ? normalized.value : textEditingState(snapshot.value, normalized.value.composition))
        : snapshot
      break
    }
    case 'replace':
      next = replaceTextState(
        normalized.value,
        event.startCodeUnitOffset,
        event.endCodeUnitOffset,
        event.text,
        event.selection,
      )
      break
    case 'composition-start':
      next = startTextComposition(
        normalized.value,
        event.startCodeUnitOffset,
        event.endCodeUnitOffset,
        event.text,
        event.selection,
      )
      break
    case 'composition-update':
      next = composeText(normalized.value, event)
      break
    case 'composition-commit':
      next = event.text === undefined ? commitTextComposition(normalized.value) : settleComposedText(normalized.value, event)
      break
    case 'composition-cancel':
      next = cancelTextComposition(normalized.value)
      break
    default:
      return fail(
        'transition-rejection',
        'invalid-text-event',
        'Text event type is not supported.',
      )
  }
  return next.ok
    ? createMachineUpdate<TextEditingState, never>(next.value)
    : next
}

export function slicePlainText(
  text: string,
  startCodeUnitOffset: number,
  endCodeUnitOffset: number,
): Result<string> {
  const range = validateRange(text, startCodeUnitOffset, endCodeUnitOffset, 'construction')
  return range.ok
    ? ok(text.slice(startCodeUnitOffset, endCodeUnitOffset))
    : range
}

export function replacePlainText(
  text: string,
  startCodeUnitOffset: number,
  endCodeUnitOffset: number,
  replacement: string,
): Result<string> {
  return replaceChecked(
    text,
    startCodeUnitOffset,
    endCodeUnitOffset,
    replacement,
    'construction',
  )
}

export function replaceTextState(
  state: TextEditingState,
  startCodeUnitOffset: number,
  endCodeUnitOffset: number,
  replacement: string,
  selection: TextSelectionInput,
): Result<TextEditingState> {
  if (state.composition !== null) {
    return fail(
      'transition-rejection',
      'composition-active',
      'Stable replacement requires composition to be inactive.',
    )
  }
  return settleComposedText(state, { startCodeUnitOffset, endCodeUnitOffset, text: replacement, selection })
}

export function startTextComposition(
  state: TextEditingState,
  startCodeUnitOffset: number,
  endCodeUnitOffset: number,
  composingText: string,
  selection: TextSelectionInput,
): Result<TextEditingState> {
  if (state.composition !== null) {
    return fail(
      'transition-rejection',
      'composition-active',
      'A text composition is already active.',
    )
  }
  const { snapshot: baseline } = state
  const snapshot = replaceIn(
    baseline.text, { startCodeUnitOffset, endCodeUnitOffset, text: composingText, selection }, canonicalTextStates.has(state),
  )
  if (!snapshot.ok) return snapshot
  const composition = freezeComposition({
    baseline,
    startCodeUnitOffset,
    endCodeUnitOffset,
    composingText,
  })
  return ok(textEditingState(snapshot.value, composition))
}

export function updateTextComposition(
  state: TextEditingState,
  composingText: string,
  selection: TextSelectionInput,
): Result<TextEditingState> {
  return composeText(state, { text: composingText, selection })
}

function composeText(
  state: TextEditingState,
  { text, selection, startCodeUnitOffset, endCodeUnitOffset }: Pick<TextReplacement, 'text' | 'selection'> & Partial<TextReplacement>,
): Result<TextEditingState> {
  const current = state.composition
  if (current === null) {
    return fail(
      'transition-rejection',
      'composition-inactive',
      'Text composition update requires an active composition.',
    )
  }
  const range = {
    startCodeUnitOffset: startCodeUnitOffset ?? current.startCodeUnitOffset,
    endCodeUnitOffset: endCodeUnitOffset ?? current.endCodeUnitOffset,
  }
  const snapshot = replaceIn(current.baseline.text, { ...range, text, selection }, canonicalTextStates.has(state))
  if (!snapshot.ok) return snapshot
  const composition = freezeComposition({ baseline: current.baseline, ...range, composingText: text })
  return ok(textEditingState(snapshot.value, composition))
}

/** Puts a settled passage into the text before a composition, or into the text itself when none is active. */
function settleComposedText(state: TextEditingState, settled: TextReplacement): Result<TextEditingState> {
  const { text } = state.composition?.baseline ?? state.snapshot
  const snapshot = replaceIn(text, settled, canonicalTextStates.has(state))
  if (!snapshot.ok) return snapshot
  return ok(state.composition === null && sameSnapshot(state.snapshot, snapshot.value) ? state : stateFromSnapshot(snapshot.value))
}

function replaceIn(
  source: string,
  { startCodeUnitOffset, endCodeUnitOffset, text, selection }: TextReplacement,
  sourceIsCanonical: boolean,
): Result<TextSnapshot> {
  const replaced = replaceChecked(
    source, startCodeUnitOffset, endCodeUnitOffset, text, 'transition-rejection', sourceIsCanonical,
  )
  return replaced.ok ? createSnapshot(replaced.value, selection, 'transition-rejection', true) : replaced
}

export function commitTextComposition(state: TextEditingState): Result<TextEditingState> {
  if (state.composition === null) {
    return fail(
      'transition-rejection',
      'composition-inactive',
      'Text composition commit requires an active composition.',
    )
  }
  return ok(stateFromSnapshot(state.snapshot))
}

export function cancelTextComposition(state: TextEditingState): Result<TextEditingState> {
  if (state.composition === null) {
    return fail(
      'transition-rejection',
      'composition-inactive',
      'Text composition cancel requires an active composition.',
    )
  }
  return ok(stateFromSnapshot(state.composition.baseline))
}

/**
 * Where a selection belongs once `next` takes the place of a text: beside the same characters, or at the end when it
 * was there. An owner that answers with another text changes what was just typed, before the caret, so what stands
 * after the change keeps its distance to the end.
 */
export function remapTextSelection(selection: TextSelectionInput, previous: string, next: string): TextSelectionInput {
  let start = 0
  while (start < Math.min(previous.length, next.length) && previous.charCodeAt(start) === next.charCodeAt(start)) start += 1
  if (!isKnownTextCodeUnitBoundary(previous, start) || !isKnownTextCodeUnitBoundary(next, start)) start -= 1
  const place = (offset: number): number => {
    if (offset === previous.length) return next.length
    if (offset <= start) return offset
    const mapped = Math.max(start, next.length - (previous.length - offset))
    return isKnownTextCodeUnitBoundary(next, mapped) ? mapped : mapped - 1
  }
  return Object.freeze({
    anchorCodeUnitOffset: place(selection.anchorCodeUnitOffset), focusCodeUnitOffset: place(selection.focusCodeUnitOffset),
  })
}

/** The state with another text in the place of its own. It ends a composition and keeps the place of the selection. */
export function remapTextState(state: TextEditingState, text: string): TextEditingState {
  const { selection, text: previous } = state.snapshot
  return previous === text && state.composition === null
    ? state
    : createTextEditingState(text, remapTextSelection(selection, previous, text))
}

function createSnapshot(
  text: string,
  selection: TextSelectionInput,
  errorClass: TextErrorClass,
  textIsCanonical = false,
): Result<TextSnapshot> {
  if (!textIsCanonical && !isWellFormedPlainText(text)) {
    return fail(errorClass, 'ill-formed-text', 'Plain text must be a well-formed UTF-16 string.')
  }
  if (!isObject(selection)) {
    return fail(
      errorClass,
      'invalid-text-selection',
      'Text selection must provide anchor and focus code-unit offsets.',
    )
  }
  const anchor = selection.anchorCodeUnitOffset
  const focus = selection.focusCodeUnitOffset
  const anchorError = validateOffset(
    text,
    anchor,
    'anchorCodeUnitOffset',
    errorClass,
  )
  if (anchorError !== null) return anchorError
  const focusError = validateOffset(
    text,
    focus,
    'focusCodeUnitOffset',
    errorClass,
  )
  if (focusError !== null) return focusError
  const textSelection: TextSelection = Object.freeze({
    anchorCodeUnitOffset: anchor,
    focusCodeUnitOffset: focus,
    startCodeUnitOffset: Math.min(anchor, focus),
    endCodeUnitOffset: Math.max(anchor, focus),
    direction: anchor === focus ? 'none' : anchor < focus ? 'forward' : 'backward',
  })
  return ok(Object.freeze({ text, selection: textSelection }))
}

function normalizeEditingState(
  state: TextEditingState,
  errorClass: TextErrorClass,
): Result<TextEditingState> {
  if (isObject(state) && canonicalTextStates.has(state)) return ok(state)
  if (!isObject(state)) {
    return fail(errorClass, 'invalid-text-state', 'Text editing state must be an object.')
  }
  const snapshot = normalizeSnapshot(state.snapshot, errorClass)
  if (!snapshot.ok) return snapshot
  const composition = state.composition
  if (composition === null) return ok(stateFromSnapshot(snapshot.value))
  if (!isObject(composition)) {
    return fail(
      errorClass,
      'invalid-text-composition',
      'Text composition must be null or a composition snapshot.',
    )
  }
  const baselineInput = composition.baseline
  const startCodeUnitOffset = composition.startCodeUnitOffset
  const endCodeUnitOffset = composition.endCodeUnitOffset
  const composingText = composition.composingText
  const baseline = normalizeSnapshot(baselineInput, errorClass)
  if (!baseline.ok) return baseline
  const projected = replaceChecked(
    baseline.value.text,
    startCodeUnitOffset,
    endCodeUnitOffset,
    composingText,
    errorClass,
    true,
  )
  if (!projected.ok) return projected
  if (projected.value !== snapshot.value.text) {
    return fail(
      errorClass,
      'inconsistent-composition-snapshot',
      'Text composition snapshot must equal its baseline replacement.',
    )
  }
  return ok(textEditingState(
    snapshot.value,
    freezeComposition({
      baseline: baseline.value,
      startCodeUnitOffset,
      endCodeUnitOffset,
      composingText,
    }),
  ))
}

function normalizeSnapshot(
  snapshot: TextSnapshot,
  errorClass: TextErrorClass,
): Result<TextSnapshot> {
  if (!isObject(snapshot)) {
    return fail(errorClass, 'invalid-text-snapshot', 'Text snapshot must be an object.')
  }
  return createSnapshot(snapshot.text, snapshot.selection, errorClass)
}

function replaceChecked(
  text: string,
  startCodeUnitOffset: number,
  endCodeUnitOffset: number,
  replacement: string,
  errorClass: TextErrorClass,
  sourceIsCanonical = false,
): Result<string> {
  const range = sourceIsCanonical
    ? validateKnownTextRange(text, startCodeUnitOffset, endCodeUnitOffset, errorClass)
    : validateRange(text, startCodeUnitOffset, endCodeUnitOffset, errorClass)
  if (!range.ok) return range
  if (!isWellFormedPlainText(replacement)) {
    return fail(
      errorClass,
      'ill-formed-replacement',
      'Replacement text must be a well-formed UTF-16 string.',
    )
  }
  return ok(
    text.slice(0, startCodeUnitOffset) + replacement + text.slice(endCodeUnitOffset),
  )
}

function validateRange(
  text: string,
  startCodeUnitOffset: number,
  endCodeUnitOffset: number,
  errorClass: TextErrorClass,
): Result<true> {
  if (!isWellFormedPlainText(text)) {
    return fail(errorClass, 'ill-formed-text', 'Plain text must be a well-formed UTF-16 string.')
  }
  return validateKnownTextRange(text, startCodeUnitOffset, endCodeUnitOffset, errorClass)
}

function validateKnownTextRange(
  text: string,
  startCodeUnitOffset: number,
  endCodeUnitOffset: number,
  errorClass: TextErrorClass,
): Result<true> {
  const startError = validateOffset(text, startCodeUnitOffset, 'startCodeUnitOffset', errorClass)
  if (startError !== null) return startError
  const endError = validateOffset(text, endCodeUnitOffset, 'endCodeUnitOffset', errorClass)
  if (endError !== null) return endError
  if (startCodeUnitOffset > endCodeUnitOffset) {
    return fail(
      errorClass,
      'invalid-text-range',
      'Text replacement start must not exceed its end.',
      { startCodeUnitOffset, endCodeUnitOffset },
    )
  }
  return ok(true)
}

function validateOffset(
  text: string,
  offset: number,
  name: string,
  errorClass: TextErrorClass,
): Result<never> | null {
  if (!Number.isSafeInteger(offset) || offset < 0 || offset > text.length) {
    return fail(
      errorClass,
      'invalid-text-offset',
      `${name} must be a safe UTF-16 code-unit offset within the text.`,
      { [name]: offset, codeUnitLength: text.length },
    )
  }
  if (!isKnownTextCodeUnitBoundary(text, offset)) {
    return fail(
      errorClass,
      'surrogate-boundary',
      `${name} must not split a UTF-16 surrogate pair.`,
      { [name]: offset },
    )
  }
  return null
}

function stateFromSnapshot(snapshot: TextSnapshot): TextEditingState {
  return textEditingState(snapshot, null)
}

function textEditingState(
  snapshot: TextSnapshot,
  composition: TextComposition | null,
): TextEditingState {
  const state = Object.freeze({ snapshot, composition })
  canonicalTextStates.add(state)
  return state
}

function freezeComposition(composition: TextComposition): TextComposition {
  return Object.freeze(composition)
}

function sameSnapshot(left: TextSnapshot, right: TextSnapshot): boolean {
  return (
    left.text === right.text &&
    left.selection.anchorCodeUnitOffset === right.selection.anchorCodeUnitOffset &&
    left.selection.focusCodeUnitOffset === right.selection.focusCodeUnitOffset
  )
}

function isHighSurrogate(code: number): boolean {
  return code >= 0xd800 && code <= 0xdbff
}

function isLowSurrogate(code: number): boolean {
  return code >= 0xdc00 && code <= 0xdfff
}

function isKnownTextCodeUnitBoundary(text: string, offset: number): boolean {
  if (offset === 0 || offset === text.length) return true
  return !(isHighSurrogate(text.charCodeAt(offset - 1)) && isLowSurrogate(text.charCodeAt(offset)))
}

function isObject(value: unknown): value is object {
  return typeof value === 'object' && value !== null
}
