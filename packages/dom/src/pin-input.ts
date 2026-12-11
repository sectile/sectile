import { createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import { unwrap } from '@sectile/core/result'
import type { Result } from '@sectile/core'
import type { RevisionSnapshot } from '@sectile/core/revision'
import { applyPinInputEvent, tryCreatePinInputState, type PinInputCommand, type PinInputEvent, type PinInputPolicies, type PinInputState } from '@sectile/core/pin-input'
export type { PinInputPolicies } from '@sectile/core/pin-input'
import { setInteractionAttributes } from './interaction/interaction.attributes.js'
import { printableKey } from './interaction/keyboard.js'
import { createSemanticController, type SemanticController } from '@sectile/core/adapter-runtime'

export interface PinInputOptions { readonly root: HTMLElement; readonly inputs: readonly HTMLInputElement[]; readonly policies?: PinInputPolicies; readonly disabled?: boolean; readonly readOnly?: boolean; readonly value?: string; readonly defaultValue?: string; readonly label?: string; readonly onValueChange?: (value: string) => void; readonly onComplete?: (value: string) => void; readonly onUpdate?: () => void }

export type PinInputValueChangeHandler = NonNullable<PinInputOptions['onValueChange']>
export type PinInputCompleteHandler = NonNullable<PinInputOptions['onComplete']>
export type PinInputUpdateHandler = NonNullable<PinInputOptions['onUpdate']>
export type PinInputEffect = PinInputCommand
export interface PinInputConnection { getSnapshot(): RevisionSnapshot<PinInputState>; syncControlledValue(value: string): Result<RevisionSnapshot<PinInputState>>; handleEvent(event: PinInputEvent): boolean; disconnect(): void }
export interface PinInputRootAttributesOptions { readonly label?: string; readonly disabled?: boolean }
export interface PinInputInputAttributesOptions { readonly index: number; readonly current: number }
type PinInputAttributeRecord = Readonly<Record<string, string | number | undefined>>

/** Accessibility attributes the pin input connection projects on its root, for server rendering and hydration. */
export function getPinInputRootAttributes(options: PinInputRootAttributesOptions = {}): PinInputAttributeRecord {
  return Object.freeze({
    role: 'group', ...(options.label === undefined ? {} : { 'aria-label': options.label }),
    'aria-disabled': options.disabled === true ? 'true' : undefined,
  })
}

/** Keyboard entry the pin input connection projects on one input: only the current input is a Tab stop. */
export function getPinInputInputAttributes(options: PinInputInputAttributesOptions): PinInputAttributeRecord {
  return Object.freeze({ tabindex: options.index === options.current ? 0 : -1 })
}

export function createPinInput(options: PinInputOptions): FacadeConnection<PinInputConnection> {
  return unwrap(tryCreatePinInput(options))
}

export function tryCreatePinInput(options: PinInputOptions): Result<FacadeConnection<PinInputConnection>> {
  return createFacadeConnection(options, tryCreatePinInputConnection)
}

function tryCreatePinInputConnection(options: PinInputOptions): Result<PinInputConnection> {
  const controlled = options.value !== undefined
  const runtime = createSemanticController<PinInputState, PinInputEvent, PinInputCommand, PinInputEffect>({
    interaction: options,
    interactionIntent: (event) => event === 'next' || event === 'previous' || (typeof event === 'object' && event.type === 'focus') ? 'navigate' : 'mutate',
    initial: tryCreatePinInputState(options.inputs.length, options.value ?? options.defaultValue ?? ''),
    reducer: (state, event) => applyPinInputEvent(options.inputs.length, state, event, options.policies),
    reconcile: (previous, proposed) => controlled
      ? pinInputStateAtCurrent(options.inputs.length, previous.values, proposed.current)
      : { ok: true, value: proposed },
    notify: (previous, proposed) => { const before = previous.values.join(''); const after = proposed.values.join(''); if (before !== after) options.onValueChange?.(after) },
    toEffect: (command) => command,
  })
  return runtime.ok ? { ok: true, value: new DOMPinInputConnection(options, runtime.value, controlled) } : runtime
}
class DOMPinInputConnection implements PinInputConnection {
  readonly #listeners: Array<() => void> = []
  readonly #options: PinInputOptions
  readonly #runtime: SemanticController<PinInputState, PinInputEvent, PinInputEffect>
  readonly #controlled: boolean
  readonly #composing = new Set<HTMLInputElement>()
  #active = true
  constructor(options: PinInputOptions, runtime: SemanticController<PinInputState, PinInputEvent, PinInputEffect>, controlled: boolean) {
    this.#options = options; this.#runtime = runtime; this.#controlled = controlled
    const rootAttributes = getPinInputRootAttributes(options.label === undefined ? {} : { label: options.label })
    for (const name of ['role', 'aria-label'] as const) { const value = rootAttributes[name]; if (value !== undefined) options.root.setAttribute(name, String(value)) }
    setInteractionAttributes(options.root, options)
    options.inputs.forEach((input, index) => {
      input.maxLength = 1; input.inputMode = 'numeric'; input.disabled = options.disabled === true; input.readOnly = options.readOnly === true
      if (input.getAttribute('aria-label') === null && input.getAttribute('aria-labelledby') === null) {
        const generatedLabel = `${options.label ?? 'PIN'} digit ${index + 1} of ${options.inputs.length}`
        input.setAttribute('aria-label', generatedLabel)
        this.#listeners.push(() => {
          if (input.getAttribute('aria-label') === generatedLabel) input.removeAttribute('aria-label')
        })
      }
      let ignoreNextCompositionInput = false
      const commitNativeValue = (): void => {
        const character = Array.from(input.value).at(-1)
        if (character !== undefined) this.#handleNativeInput(input, { type: 'input', value: character })
      }
      const focus = (): void => { this.handleEvent({ type: 'focus', index }) }
      const keydown = (event: KeyboardEvent): void => {
        if (this.#composing.has(input) || event.isComposing) return
        const semantic = event.key === 'ArrowLeft'
          ? 'previous'
          : event.key === 'ArrowRight'
            ? 'next'
            : event.key === 'Backspace'
              ? 'backspace'
              : event.key === 'Delete'
                ? 'delete'
                : null
        if (semantic !== null) {
          event.preventDefault()
          this.handleEvent(semantic)
        } else if (printableKey(event) !== null) selectFilledCell(input)
      }
      // Keyboards without key values still announce the insertion; a full cell would refuse it natively.
      const beforeInput = (incoming: Event): void => {
        const event = incoming as InputEvent
        if (this.#composing.has(input) || event.isComposing || !event.cancelable || event.inputType !== 'insertText'
          || typeof event.data !== 'string' || Array.from(event.data).length !== 1
          || input.value === '' || input.selectionStart !== input.selectionEnd) return
        event.preventDefault()
        this.handleEvent({ type: 'input', value: event.data })
      }
      const changed = (event: Event): void => {
        const inputEvent = event as InputEvent
        if (this.#composing.has(input) || inputEvent.isComposing) return
        const ignoreCompositionTail = ignoreNextCompositionInput
          && (inputEvent.inputType === 'insertCompositionText' || inputEvent.inputType === undefined)
        ignoreNextCompositionInput = false
        if (!ignoreCompositionTail) commitNativeValue()
      }
      const pasted = (event: ClipboardEvent): void => {
        const text = event.clipboardData?.getData('text')
        if (!text) return
        // A one-character cell would otherwise keep only the first pasted character.
        event.preventDefault()
        this.handleEvent({ type: 'paste', value: text })
      }
      const compositionStart = (): void => {
        this.#composing.add(input)
        ignoreNextCompositionInput = false
      }
      const compositionEnd = (): void => {
        if (!this.#composing.delete(input)) return
        ignoreNextCompositionInput = true
        commitNativeValue()
      }
      input.addEventListener('focus', focus)
      input.addEventListener('keydown', keydown)
      input.addEventListener('beforeinput', beforeInput)
      input.addEventListener('input', changed)
      input.addEventListener('paste', pasted)
      input.addEventListener('compositionstart', compositionStart)
      input.addEventListener('compositionend', compositionEnd)
      this.#listeners.push(() => {
        this.#composing.delete(input)
        input.removeEventListener('focus', focus)
        input.removeEventListener('keydown', keydown)
        input.removeEventListener('beforeinput', beforeInput)
        input.removeEventListener('input', changed)
        input.removeEventListener('paste', pasted)
        input.removeEventListener('compositionstart', compositionStart)
        input.removeEventListener('compositionend', compositionEnd)
      })
    })
    this.#render()
  }
  getSnapshot(): RevisionSnapshot<PinInputState> { return this.#runtime.getSnapshot() }
  syncControlledValue(value: string): Result<RevisionSnapshot<PinInputState>> { if (!this.#controlled) return { ok: false, error: { class: 'construction', code: 'controlled-shape-mismatch', message: 'Only a controlled pin input accepts external values.' } }; const result = this.#runtime.replace(pinInputStateAtCurrent(this.#options.inputs.length, value, this.#runtime.getSnapshot().state.current)); if (result.ok) { this.#render(); this.#options.onUpdate?.() } return result }
  handleEvent(event: PinInputEvent): boolean {
    const result = this.#runtime.handle(event)
    if (!result.ok) return false
    this.#render()
    this.#applyEffects(result.commands)
    this.#options.onUpdate?.()
    return true
  }
  disconnect(): void { this.#active = false; for (const remove of this.#listeners) remove(); this.#listeners.length = 0 }
  #handleNativeInput(input: HTMLInputElement, event: PinInputEvent): boolean {
    const result = this.#runtime.handle(event)
    if (!result.ok) {
      this.#render()
      return false
    }
    this.#render(input)
    this.#applyEffects(result.commands)
    this.#options.onUpdate?.()
    return true
  }
  #applyEffects(effects: readonly PinInputEffect[]): void {
    for (const effect of effects) {
      if (effect.type === 'focus-cell') queueMicrotask(() => { if (this.#active) this.#options.inputs[effect.index]?.focus() })
      else this.#options.onComplete?.(effect.value)
    }
  }
  #render(preserveInput?: HTMLInputElement): void { const state = this.#runtime.getSnapshot().state; this.#options.inputs.forEach((input, index) => { const value = state.values[index] ?? ''; if (input !== preserveInput && !this.#composing.has(input) && input.value !== value) input.value = value; input.tabIndex = getPinInputInputAttributes({ index, current: state.current })['tabindex'] as number }) }
}

/**
 * A one-character cell refuses typing at a collapsed caret once it is filled. Selecting its digit before the key's
 * native insertion lets the typed character replace it through the ordinary input path.
 */
function selectFilledCell(input: HTMLInputElement): void {
  if (input.value !== '' && input.selectionStart === input.selectionEnd) input.setSelectionRange(0, input.value.length)
}

function pinInputStateAtCurrent(length: number, value: string | readonly string[], current: number): Result<PinInputState> {
  const state = tryCreatePinInputState(length, value)
  return state.ok
    ? { ok: true, value: Object.freeze({ values: state.value.values, current }) }
    : state
}
