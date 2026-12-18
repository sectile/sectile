import { createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import { unwrap } from '@sectile/core/result'
import type { Result } from '@sectile/core'
import type { RevisionSnapshot } from '@sectile/core/revision'
import { applyTagsInputEvent, tryCreateTagsInputState, type TagsInputCommand, type TagsInputEvent, type TagsInputPolicies, type TagsInputState } from '@sectile/core/tags-input'
export type { TagsInputPolicies } from '@sectile/core/tags-input'
import { projectAccessibleLabel, setInteractionAttributes } from './interaction/interaction.attributes.js'
import { createSemanticController, type SemanticController } from '@sectile/core/adapter-runtime'
import { horizontalArrow, type ReadingDirection } from './interaction/keyboard.js'

/** Return undefined to use the owner's default removal name. */
export type TagsInputRemoveLabelResolver = (value: string, index: number) => string | undefined
export function getTagsInputRemoveLabel(value: string, index: number, resolve?: TagsInputRemoveLabelResolver): string {
  return resolve?.(value, index) ?? `Remove ${value}`
}
const tagLabels = /* @__PURE__ */ new WeakMap<HTMLElement, string>()
export interface TagsInputOptions { readonly root: HTMLElement; readonly input: HTMLInputElement; readonly direction?: ReadingDirection; readonly policies?: TagsInputPolicies; readonly disabled?: boolean; readonly readOnly?: boolean; readonly value?: readonly string[]; readonly defaultValue?: readonly string[]; readonly inputValue?: string; readonly defaultInputValue?: string; readonly label?: string; readonly removeLabel?: TagsInputRemoveLabelResolver; readonly onValueChange?: (value: readonly string[]) => void; readonly onInputValueChange?: (value: string) => void; readonly onUpdate?: () => void
  /** Splits pasted text that contains a comma or line break into tags, with the draft around the caret. */
  readonly splitPaste?: boolean
  /** Reports the tags a split paste added and the values it skipped. */
  readonly onPaste?: (added: readonly string[], skipped: readonly string[]) => void }

export type TagsInputValueChangeHandler = NonNullable<TagsInputOptions['onValueChange']>
export type TagsInputInputValueChangeHandler = NonNullable<TagsInputOptions['onInputValueChange']>
export type TagsInputUpdateHandler = NonNullable<TagsInputOptions['onUpdate']>
export type TagsInputPasteHandler = NonNullable<TagsInputOptions['onPaste']>
export interface TagsInputConnection { getSnapshot(): RevisionSnapshot<TagsInputState>; syncControlledValues(values: { readonly value?: readonly string[]; readonly inputValue?: string }): Result<RevisionSnapshot<TagsInputState>>; setTagAttributes(element: HTMLElement, index: number): void; handleEvent(event: TagsInputEvent): boolean; disconnect(): void }
export interface TagsInputRootAttributesOptions { readonly label?: string; readonly direction?: ReadingDirection; readonly disabled?: boolean }
export interface TagsInputTagAttributesOptions { readonly index: number; readonly current: number | null }
type TagsInputAttributeRecord = Readonly<Record<string, string | number | undefined>>

/** Accessibility attributes the tags input connection projects on its root, for server rendering and hydration. */
export function getTagsInputRootAttributes(options: TagsInputRootAttributesOptions = {}): TagsInputAttributeRecord {
  return Object.freeze({
    role: 'group', dir: options.direction ?? 'ltr', ...(options.label === undefined ? {} : { 'aria-label': options.label }),
    'aria-disabled': options.disabled === true ? 'true' : undefined,
  })
}

/** Accessibility attributes the tags input connection projects on one tag removal control; only the current tag is a Tab stop. */
export function getTagsInputTagAttributes(options: TagsInputTagAttributesOptions): TagsInputAttributeRecord {
  return Object.freeze({ role: 'button', tabindex: options.current === options.index ? 0 : -1 })
}

export function createTagsInput(options: TagsInputOptions): FacadeConnection<TagsInputConnection> {
  return unwrap(tryCreateTagsInput(options))
}

export function tryCreateTagsInput(options: TagsInputOptions): Result<FacadeConnection<TagsInputConnection>> {
  return createFacadeConnection(options, tryCreateTagsInputConnection)
}

function tryCreateTagsInputConnection(options: TagsInputOptions): Result<TagsInputConnection> {
  const controlled = { value: options.value !== undefined, input: options.inputValue !== undefined }
  const runtime = createSemanticController<TagsInputState, TagsInputEvent, TagsInputCommand, TagsInputCommand>({ interaction: options, interactionIntent: (event) => event === 'next' || event === 'previous' || event === 'focus-input' || (typeof event === 'object' && event.type === 'focus-tag') ? 'navigate' : 'mutate', initial: tryCreateTagsInputState(options.value ?? options.defaultValue ?? [], options.inputValue ?? options.defaultInputValue ?? ''), reducer: (state, event) => applyTagsInputEvent(state, event, options.policies), reconcile: (previous, proposed) => tryCreateTagsInputState(controlled.value ? previous.tags : proposed.tags, controlled.input ? previous.draft : proposed.draft, proposed.current), notify: [
    (previous, proposed) => { if (previous.tags.join('\u0000') !== proposed.tags.join('\u0000')) options.onValueChange?.(proposed.tags) },
    (previous, proposed) => { if (previous.draft !== proposed.draft) options.onInputValueChange?.(proposed.draft) },
  ], toEffect: (command) => command })
  return runtime.ok ? { ok: true, value: new DOMTagsInputConnection(options, runtime.value, controlled) } : runtime
}
class DOMTagsInputConnection implements TagsInputConnection {
  readonly #options: TagsInputOptions; readonly #runtime: SemanticController<TagsInputState, TagsInputEvent, TagsInputCommand>; readonly #controlled: { value: boolean; input: boolean }
  #active = true
  #composing = false
  #addAfterComposition = false
  #ignoreNextCompositionInput = false
  readonly #inputFocus = (): void => {
    if (!this.#active || this.#runtime.getSnapshot().state.current === null) return
    const result = this.#runtime.handle('focus-input')
    if (result.ok) { this.#render(); this.#options.onUpdate?.() }
  }
  readonly #inputHandler = (event: Event): void => {
    const inputEvent = event as InputEvent
    if (this.#composing || inputEvent.isComposing) return
    const ignoreCompositionTail = this.#ignoreNextCompositionInput
      && (inputEvent.inputType === 'insertCompositionText' || inputEvent.inputType === undefined)
    this.#ignoreNextCompositionInput = false
    if (ignoreCompositionTail) this.#render()
    else this.#handleNativeInput(this.#options.input.value)
  }
  readonly #paste = (event: ClipboardEvent): void => {
    if (!this.#active || !this.#options.splitPaste || this.#composing) return
    const text = event.clipboardData?.getData('text/plain')
    if (!text || !/[,\r\n]/.test(text)) return
    const input = this.#options.input, start = input.selectionStart ?? input.value.length, end = input.selectionEnd ?? input.value.length
    const values = (input.value.slice(0, start) + text + input.value.slice(end)).split(/[,\r\n]+/).filter(value => value.trim())
    if (!values.length) return
    const result = this.#runtime.handle({ type: 'add-all', values })
    if (!result.ok) return
    event.preventDefault()
    this.#render(); this.#options.onUpdate?.()
    for (const command of result.commands) {
      if (command.type === 'announce-tags' && this.#active) this.#options.onPaste?.(command.added, command.skipped)
    }
  }
  readonly #compositionStart = (): void => {
    this.#composing = true
    this.#addAfterComposition = false
    this.#ignoreNextCompositionInput = false
  }
  readonly #compositionEnd = (): void => {
    if (!this.#composing) return
    const value = this.#options.input.value
    const add = this.#addAfterComposition
    this.#composing = false
    this.#addAfterComposition = false
    this.#ignoreNextCompositionInput = true
    this.#handleNativeInput(value)
    if (add) queueMicrotask(() => { if (this.#active) this.handleEvent({ type: 'add', value }) })
  }
  readonly #keydown = (event: KeyboardEvent): void => { const fromInput = event.target === this.#options.input; if (this.#composing || event.isComposing) { if (fromInput && event.key === 'Enter') this.#addAfterComposition = true; return } const state = this.#runtime.getSnapshot().state; let semantic: TagsInputEvent | null = null; if (fromInput && (event.key === 'Enter' || event.key === ',')) semantic = { type: 'add' }; else if ((event.key === 'Backspace' || event.key === 'Delete') && state.current !== null) semantic = 'remove-current'; else if (fromInput && event.key === 'Backspace' && this.#options.input.value.length === 0) semantic = state.tags.length === 0 ? null : 'remove-last'; else semantic = horizontalArrow(event.key, this.#options.direction); if (semantic !== null) { event.preventDefault(); this.handleEvent(semantic) } }
  readonly #click = (event: MouseEvent): void => { const target = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-tags-input-index]') : null; if (target !== null && this.#options.root.contains(target)) this.handleEvent({ type: 'remove', index: Number(target.dataset['tagsInputIndex']) }) }
  constructor(options: TagsInputOptions, runtime: SemanticController<TagsInputState, TagsInputEvent, TagsInputCommand>, controlled: { value: boolean; input: boolean }) { this.#options = options; this.#runtime = runtime; this.#controlled = controlled; const rootAttributes = getTagsInputRootAttributes({ ...(options.direction === undefined ? {} : { direction: options.direction }), ...(options.label === undefined ? {} : { label: options.label }) }); for (const name of ['role', 'dir', 'aria-label'] as const) { const value = rootAttributes[name]; if (value !== undefined) options.root.setAttribute(name, String(value)) } setInteractionAttributes(options.root, options); options.input.disabled = options.disabled === true; options.input.readOnly = options.readOnly === true; options.input.addEventListener('focus', this.#inputFocus); options.input.addEventListener('input', this.#inputHandler); options.input.addEventListener('paste', this.#paste); options.input.addEventListener('compositionstart', this.#compositionStart); options.input.addEventListener('compositionend', this.#compositionEnd); options.root.addEventListener('keydown', this.#keydown); options.root.addEventListener('click', this.#click); this.#render() }
  getSnapshot(): RevisionSnapshot<TagsInputState> { return this.#runtime.getSnapshot() }
  syncControlledValues(values: { readonly value?: readonly string[]; readonly inputValue?: string }): Result<RevisionSnapshot<TagsInputState>> { if (this.#controlled.value !== (values.value !== undefined) || this.#controlled.input !== (values.inputValue !== undefined)) return { ok: false, error: { class: 'construction', code: 'controlled-shape-mismatch', message: 'Controlled tags input values must preserve their construction-time shape.' } }; const state = this.#runtime.getSnapshot().state; const result = this.#runtime.replace(tryCreateTagsInputState(this.#controlled.value ? values.value ?? [] : state.tags, this.#controlled.input ? values.inputValue ?? '' : state.draft, state.current)); if (result.ok) { this.#render(); this.#options.onUpdate?.() } return result }
  setTagAttributes(element: HTMLElement, index: number): void {
    const state = this.#runtime.getSnapshot().state, value = state.tags[index] ?? 'tag'
    const attributes = getTagsInputTagAttributes({ index, current: state.current })
    element.dataset['tagsInputIndex'] = String(index); element.setAttribute('role', String(attributes['role']))
    projectAccessibleLabel(element, tagLabels, () => getTagsInputRemoveLabel(value, index, this.#options.removeLabel))
    element.tabIndex = attributes['tabindex'] as number
  }
  handleEvent(event: TagsInputEvent): boolean { const result = this.#runtime.handle(event); if (!result.ok) return false; this.#render(); for (const effect of result.commands) { if (effect.type === 'focus-input') queueMicrotask(() => { if (this.#active) this.#options.input.focus() }); else if (effect.type === 'focus-tag') queueMicrotask(() => { if (this.#active) this.#options.root.querySelector<HTMLElement>(`[data-tags-input-index="${effect.index}"]`)?.focus() }) } this.#options.onUpdate?.(); return true }
  #handleNativeInput(value: string): boolean { const result = this.#runtime.handle({ type: 'input', value }); if (!result.ok) { this.#render(); return false } this.#options.onUpdate?.(); return true }
  disconnect(): void { this.#active = false; this.#options.input.removeEventListener('focus', this.#inputFocus); this.#options.input.removeEventListener('input', this.#inputHandler); this.#options.input.removeEventListener('paste', this.#paste); this.#options.input.removeEventListener('compositionstart', this.#compositionStart); this.#options.input.removeEventListener('compositionend', this.#compositionEnd); this.#options.root.removeEventListener('keydown', this.#keydown); this.#options.root.removeEventListener('click', this.#click) }
  #render(): void { if (this.#composing) return; const draft = this.#runtime.getSnapshot().state.draft; if (this.#options.input.value !== draft) this.#options.input.value = draft }
}
