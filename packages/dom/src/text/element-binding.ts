import { isWellFormedPlainText, type TextEditingState, type TextReplacement, type TextSelectionInput } from '@sectile/core/text'
import { ConnectionListeners } from '../internal/connection-listeners.js'
import type { TextElement, TextInput } from './text.contracts.js'

export interface DOMTextElementBindingOptions {
  readonly element: TextElement
  readonly getState: () => TextEditingState
  readonly dispatch: (input: TextInput) => boolean
  /** A text that the element shows instead of that of the state, or null. */
  readonly shown?: () => string | null
  readonly observeSelection?: boolean
  readonly keydown?: (event: KeyboardEvent) => void
  readonly blur?: (event: FocusEvent) => void
}

interface ActiveComposition {
  /** The text before the composition, and the range that it started with. */
  readonly baseText: string
  readonly startCodeUnitOffset: number
  readonly endCodeUnitOffset: number
  /** What was accepted of it last. */
  taken: NativeText | null
}

export interface NativeReplacement {
  readonly startCodeUnitOffset: number
  readonly endCodeUnitOffset: number
  readonly text: string
  readonly inspectedCodeUnits: number
}

const bindingEvents = ['input', 'search', 'compositionstart', 'compositionend'] as const
const selectionEvents = ['select', 'selectionchange', 'focus'] as const

export class DOMTextElementBinding implements EventListenerObject {
  readonly #element: TextElement
  readonly #getState: () => TextEditingState
  readonly #dispatch: (input: TextInput) => boolean
  readonly #readShown: (() => string | null) | undefined
  /** What the element shows instead of the text of the state since the last render. */
  #shown: string | null = null
  readonly #observeSelection: boolean
  readonly #keydown: ((event: KeyboardEvent) => void) | undefined
  readonly #blur: ((event: FocusEvent) => void) | undefined
  readonly #listeners = new ConnectionListeners()
  #event: Event | undefined
  #active = true
  #disconnected = false
  #composing = false
  #compositionEnding = false
  #composition: ActiveComposition | null = null
  #compositionGeneration = 0
  #lastObservedText = ''
  #lastObservedSelection: TextSelectionInput | null = null
  #selectionDocument: Document | null = null

  public constructor(options: DOMTextElementBindingOptions) {
    this.#element = options.element
    this.#getState = options.getState
    this.#dispatch = options.dispatch
    this.#readShown = options.shown
    this.#observeSelection = options.observeSelection === true
    this.#keydown = options.keydown; this.#blur = options.blur
    try {
      this.#bind()
      this.render()
    } catch (error) {
      this.disconnect()
      throw error
    }
  }

  /** The native event being translated, for a dispatch that names its cause. */
  public get event(): Event | undefined { return this.#event }

  public handleEvent(event: Event): void {
    if (!this.#active) return
    const previous = this.#event
    this.#event = event
    try { this.#translate(event) }
    finally { this.#event = previous }
  }

  #translate(event: Event): void {
    switch (event.type) {
      case 'keydown': this.#keydown?.(event as KeyboardEvent); return
      case 'blur':
        // A field that leaves settles its draft now, which a composition that is just over belongs to.
        this.#settleEnded()
        if (!this.#active) return
        this.#releaseDocumentSelection()
        this.#blur?.(event as FocusEvent)
        return
      case 'focus':
        if (this.#observeSelection) { this.#observeDocumentSelection(); this.#reconcileSelection() }
        return
      case 'select':
      case 'selectionchange':
        if (!this.#observeSelection) return
        if (event.target !== this.#element
          && (event.target !== this.#selectionDocument || !this.#element.matches(':focus'))) return
        this.#reconcileSelection()
        return
      case 'compositionstart': this.#startComposition(); return
      case 'compositionend': this.#endComposition(); return
      case 'search':
        if (!this.isComposing) this.#reconcileNativeInput('insertReplacementText')
        return
    }
    if (this.isComposing) { this.#compose(); return }
    const inputType = (event as Partial<InputEvent>).inputType
    this.#reconcileNativeInput(typeof inputType === 'string' ? inputType : 'insertReplacementText')
  }

  public get isComposing(): boolean {
    return this.#composing || this.#compositionEnding
  }
  public get isActive(): boolean { return this.#active }

  public hasDraft(committedText: string): boolean {
    // A rejected IME update can still be visible after the composition ends.
    // Date and time input types can normalize the assigned canonical text.
    return this.#getState().snapshot.text !== committedText
      || (this.#element.type === 'text' && this.#element.value !== (this.#shown ?? committedText))
  }

  /** Where the caret is now. Null while the element shows another text than that of the state, or when it has no caret. */
  public get selection(): TextSelectionInput | null {
    return this.isComposing || this.#element.value !== this.#getState().snapshot.text ? null : selectionFromElement(this.#element)
  }

  public handleBeforeInput(_event: InputEvent): boolean {
    return false
  }

  /** Exact explicit edits must survive native value normalization before any proposal. */
  public acceptsReplacement(input: Extract<TextInput, { readonly type: 'input' }>): boolean {
    const text = input.text, element = this.#element
    if (typeof text !== 'string') return false
    if (element.localName === 'textarea') return !text.includes('\r')
    if (element.localName !== 'input') return true
    if (text.includes('\r') || text.includes('\n')) return false
    const type = (element as HTMLInputElement).type
    // The url and email states strip leading and trailing ASCII whitespace from their value.
    if (type !== 'url' && type !== 'email') return true
    const source = this.#getState().snapshot.text, start = input.startCodeUnitOffset, end = input.endCodeUnitOffset
    // Core owns invalid ranges; this admission only inspects representable boundaries.
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || end < start || end > source.length) return true
    if (source.length - (end - start) + text.length === 0) return true
    const first = start > 0 ? source.charCodeAt(0) : text.length > 0 ? text.charCodeAt(0) : source.charCodeAt(end)
    const last = end < source.length ? source.charCodeAt(source.length - 1) : text.length > 0 ? text.charCodeAt(text.length - 1) : source.charCodeAt(start - 1)
    return !nativeASCIIWhitespace(first) && !nativeASCIIWhitespace(last)
  }

  public render(): void {
    if (!this.#active || this.isComposing) return
    const snapshot = this.#getState().snapshot
    const shown = this.#shown = this.#readShown?.() ?? null, text = shown ?? snapshot.text
    const replaced = this.#element.value !== text
    if (replaced) this.#element.value = text
    this.#lastObservedText = this.#element.value
    // The selection of the state belongs to its own text.
    if (shown !== null) return
    const selection = selectionFromElement(this.#element), observed = this.#lastObservedSelection
    // A state that repeats the last observed selection is older than another one on the element, whose event is still to
    // come: Chromium announces the focus of `select()` before it selects.
    if (!replaced && selection !== null && observed !== null && sameSelection(snapshot.selection, observed)) return
    if (this.#observeSelection) this.#lastObservedSelection = snapshot.selection
    if (selection === null || sameSelection(selection, snapshot.selection)) return
    this.#element.setSelectionRange(
      snapshot.selection.startCodeUnitOffset,
      snapshot.selection.endCodeUnitOffset,
      snapshot.selection.direction,
    )
  }

  /** Pause native observation without publishing a text or composition transition. */
  public suspend(): void {
    if (!this.#active) return
    this.#active = false
    this.#compositionGeneration += 1
    this.#lastObservedSelection = null
    this.#listeners.remove()
    this.#releaseDocumentSelection()
  }

  public resume(): void {
    if (this.#disconnected || this.#active) return
    this.#active = true
    this.#bind()
    try {
      // A detached native IME session cannot be resumed. Settle only the last
      // observed proposal through Core; never ingest edits made while paused.
      const composition = this.#composition
      if (composition !== null) {
        // A failed attempt can be repeated.
        try { this.#commitComposition() } catch (error) { this.#composition = composition; throw error }
      }
      this.render()
    } catch (error) {
      this.suspend()
      throw error
    }
  }

  /** Settles a composition on what the element holds, for a control that goes on before the input method does. */
  public endComposition(): void {
    if (!this.#active || !this.isComposing) return
    if (this.#composing) this.#compose()
    this.#compositionGeneration += 1
    this.#commitComposition()
  }

  public disconnect(): void {
    if (this.#disconnected) return
    this.#disconnected = true
    this.suspend()
  }
  #bind(): void {
    const listen = (type: string): void => { this.#listeners.add(this.#element, type, (event) => { this.handleEvent(event) }) }
    for (const type of bindingEvents) listen(type)
    if (this.#observeSelection) {
      for (const type of selectionEvents) listen(type)
      if (this.#element.matches?.(':focus')) this.#observeDocumentSelection()
    }
    if (this.#keydown) listen('keydown')
    if (this.#blur || this.#observeSelection) listen('blur')
  }

  #observeDocumentSelection(): void {
    const document = this.#element.ownerDocument
    if (!document || document === this.#selectionDocument) return
    this.#releaseDocumentSelection()
    this.#selectionDocument = document
    document.addEventListener('selectionchange', this)
  }

  #releaseDocumentSelection(): void {
    this.#selectionDocument?.removeEventListener('selectionchange', this)
    this.#selectionDocument = null
  }

  #reconcileSelection(): void {
    if (this.isComposing) return
    const selection = selectionFromElement(this.#element)
    if (selection === null || this.#lastObservedSelection !== null && sameSelection(selection, this.#lastObservedSelection)) return
    // Offsets of an edit that is not heard or not answered yet do not count in the text of the state.
    const text = this.#element.value
    if (text !== this.#lastObservedText || text !== this.#getState().snapshot.text) return
    this.#lastObservedSelection = selection
    if (!this.#dispatch({ type: 'select', selection })) this.render()
  }

  #reconcileNativeInput(inputType: string): void {
    const native = readNativeText(this.#element)
    if (native.text === this.#lastObservedText) return
    const replacement = this.#replacementFor(native, inputType)
    // An owner may answer with a composition that is over by now.
    const accepted = this.#dispatch(this.#getState().composition === null
      ? { type: 'input', inputType, ...replacement } : { type: 'composition-commit', ...replacement })
    if (accepted) this.#observe()
    else this.render()
  }

  /**
   * What the element changes in the text that the state holds. An owner that has not answered to an edit yet still holds
   * the text before it, and is asked for both at the next one. No edit then starts from a text that nobody accepted.
   */
  #replacementFor({ text, selection }: NativeText, inputType: string): TextReplacement {
    const { composition, snapshot } = this.#getState(), started = this.#composition
    const base = composition?.baseline.text ?? snapshot.text
    const range = composition ?? (started?.baseText === base ? started : null)
    const { startCodeUnitOffset, endCodeUnitOffset, text: passage } =
      (range === null ? null : replacementWithin(range, base, text)) ?? deriveNativeReplacement(base, text)
    const caret = replacesWhole(inputType) ? text.length : startCodeUnitOffset + passage.length
    return { startCodeUnitOffset, endCodeUnitOffset, text: passage, selection: selection ?? collapsedSelection(caret) }
  }

  #observe(): void {
    this.#lastObservedText = this.#element.value
    if (this.#observeSelection) this.#lastObservedSelection = selectionFromElement(this.#element)
  }

  /** Takes a composition that is over without waiting for the end of the task. */
  #settleEnded(): void {
    if (!this.#compositionEnding) return
    this.#compositionGeneration += 1
    this.#commitComposition()
  }

  #startComposition(): void {
    this.#settleEnded()
    if (!this.#active || this.#composing) return
    const { text, selection: native } = readNativeText(this.#element), { snapshot } = this.#getState()
    const selection = native ?? (snapshot.text === text ? snapshot.selection : collapsedSelection(text.length))
    this.#composing = true
    this.#composition = {
      baseText: text,
      startCodeUnitOffset: Math.min(selection.anchorCodeUnitOffset, selection.focusCodeUnitOffset),
      endCodeUnitOffset: Math.max(selection.anchorCodeUnitOffset, selection.focusCodeUnitOffset),
      taken: null,
    }
    this.#compose({ text, selection })
  }

  #compose(native: NativeText = readNativeText(this.#element)): void {
    const composition = this.#composition
    if (composition === null || (composition.taken !== null && sameNativeText(composition.taken, native))) return
    const type = this.#getState().composition === null ? 'composition-start' : 'composition-update'
    if (this.#dispatch({ type, ...this.#replacementFor(native, COMPOSITION) })) composition.taken = native
  }

  #endComposition(): void {
    if (!this.#composing) return
    this.#compose()
    this.#composing = false
    this.#compositionEnding = true
    const generation = ++this.#compositionGeneration
    queueMicrotask(() => {
      if (!this.#active || generation !== this.#compositionGeneration) return
      this.#commitComposition()
    })
  }

  #commitComposition(): void {
    const taken = this.#composition?.taken ?? null
    const replacement = taken === null ? null : this.#replacementFor(taken, COMPOSITION)
    this.#composition = null
    this.#composing = this.#compositionEnding = false
    const accepted = replacement !== null && this.#dispatch({ type: 'composition-commit', ...replacement })
    // The element keeps the text until its owner answers. A part that was refused gives way to the accepted text.
    if (accepted && this.#element.value === taken?.text) this.#observe()
    else this.render()
  }
}

/** What the element holds. An email field, among others, has no selection to tell. */
interface NativeText { readonly text: string; readonly selection: TextSelectionInput | null }

function readNativeText(element: TextElement): NativeText {
  return { text: element.value, selection: selectionFromElement(element) }
}

function sameNativeText(left: NativeText, right: NativeText): boolean {
  return left.text === right.text && (left.selection === null || right.selection === null
    ? left.selection === right.selection
    : sameSelection(left.selection, right.selection))
}

const COMPOSITION = 'insertCompositionText'

/** The passage that stands in a range, or null when something outside of it changed as well. */
function replacementWithin(
  { startCodeUnitOffset, endCodeUnitOffset }: Pick<TextReplacement, 'startCodeUnitOffset' | 'endCodeUnitOffset'>,
  previous: string,
  next: string,
): Omit<TextReplacement, 'selection'> | null {
  const end = next.length - (previous.length - endCodeUnitOffset)
  return end >= startCodeUnitOffset
    && next.startsWith(previous.slice(0, startCodeUnitOffset)) && next.endsWith(previous.slice(endCodeUnitOffset))
    ? { startCodeUnitOffset, endCodeUnitOffset, text: next.slice(startCodeUnitOffset, end) }
    : null
}

function nativeASCIIWhitespace(code: number): boolean {
  return code === 9 || code === 10 || code === 12 || code === 13 || code === 32
}

export function deriveNativeReplacement(previous: string, next: string): NativeReplacement {
  let inspectedCodeUnits = next.length
  if (!isWellFormedPlainText(next)) {
    return Object.freeze({
      startCodeUnitOffset: 0,
      endCodeUnitOffset: previous.length,
      text: next,
      inspectedCodeUnits,
    })
  }
  let start = 0
  const sharedLength = Math.min(previous.length, next.length)
  while (start < sharedLength) {
    inspectedCodeUnits += 1
    if (previous[start] !== next[start]) break
    start += 1
  }
  while (start > 0 && (!isNativeTextBoundary(previous, start) || !isNativeTextBoundary(next, start))) {
    inspectedCodeUnits += 1
    start -= 1
  }

  let previousEnd = previous.length
  let nextEnd = next.length
  while (previousEnd > start && nextEnd > start) {
    inspectedCodeUnits += 1
    if (previous[previousEnd - 1] !== next[nextEnd - 1]) break
    previousEnd -= 1
    nextEnd -= 1
  }
  while (!isNativeTextBoundary(previous, previousEnd) || !isNativeTextBoundary(next, nextEnd)) {
    inspectedCodeUnits += 1
    previousEnd += 1
    nextEnd += 1
  }
  return Object.freeze({
    startCodeUnitOffset: start,
    endCodeUnitOffset: previousEnd,
    text: next.slice(start, nextEnd),
    inspectedCodeUnits,
  })
}

function selectionFromElement(element: TextElement): TextSelectionInput | null {
  const start = element.selectionStart
  const end = element.selectionEnd
  if (start === null || end === null) return null
  return element.selectionDirection === 'backward'
    ? { anchorCodeUnitOffset: end, focusCodeUnitOffset: start }
    : { anchorCodeUnitOffset: start, focusCodeUnitOffset: end }
}

function sameSelection(left: TextSelectionInput, right: TextSelectionInput): boolean {
  return left.anchorCodeUnitOffset === right.anchorCodeUnitOffset
    && left.focusCodeUnitOffset === right.focusCodeUnitOffset
}

function collapsedSelection(offset: number): TextSelectionInput {
  return Object.freeze({ anchorCodeUnitOffset: offset, focusCodeUnitOffset: offset })
}

function isNativeTextBoundary(text: string, offset: number): boolean {
  if (offset <= 0 || offset >= text.length) return true
  const before = text.charCodeAt(offset - 1)
  const after = text.charCodeAt(offset)
  return !(
    before >= 0xd800 && before <= 0xdbff
    && after >= 0xdc00 && after <= 0xdfff
  )
}

/** Whether an edit leaves the caret at the end of the text rather than behind what it changed. */
function replacesWhole(inputType: string): boolean {
  return inputType === 'insertReplacementText' || inputType === 'historyUndo' || inputType === 'historyRedo'
}
