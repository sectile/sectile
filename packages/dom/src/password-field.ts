import { formEventRoot } from './internal/form-events.js'

export type PasswordConcealTrigger = 'submit' | 'reset' | 'pagehide' | 'blur'
/** `disabled` reports a field that became disabled while it was revealed: a disabled field is concealed. */
export type PasswordRevealTrigger = 'toggle' | PasswordConcealTrigger | 'controlled' | 'disabled'

export interface PasswordFieldRevealDetails {
  readonly trigger: PasswordRevealTrigger
}

export interface PasswordFieldOptions {
  readonly input: HTMLInputElement
  /** Controlled reveal state; the owner applies a proposal through `syncControlledValues`. */
  readonly revealed?: boolean
  readonly defaultRevealed?: boolean
  /** Events that return a revealed field to concealed. Defaults to submit, reset and pagehide. */
  readonly concealOn?: readonly PasswordConcealTrigger[]
  readonly disabled?: boolean
  readonly onRevealedChange?: (revealed: boolean, details: PasswordFieldRevealDetails) => void
}

export type PasswordFieldRevealedChangeHandler = NonNullable<PasswordFieldOptions['onRevealedChange']>

export interface PasswordFieldControlledValues {
  readonly revealed: boolean
}

/** Options a connection accepts after it was created. A key that is present replaces the option; an absent key keeps it. */
export interface PasswordFieldConfiguration {
  readonly disabled?: boolean | undefined
  readonly concealOn?: readonly PasswordConcealTrigger[] | undefined
}

export interface PasswordFieldConnection {
  /** The displayed state: a disabled field is always concealed. */
  getRevealed(): boolean
  /** False when a disabled field is asked to reveal. A change during IME composition is applied when it ends. */
  setRevealed(revealed: boolean): boolean
  toggle(): boolean
  syncControlledValues(values: PasswordFieldControlledValues): void
  /**
   * Replace `disabled` or `concealOn` without a new connection, so an IME session or the reveal state is never cut.
   * A field that becomes disabled while revealed conceals and reports the change with the trigger `disabled`; the
   * reveal state is not restored when it is enabled again. A controlled owner receives the proposal and decides.
   */
  configure(configuration: PasswordFieldConfiguration): void
  disconnect(): void
}

export interface PasswordFieldInputAttributesOptions {
  readonly revealed?: boolean
}

export interface PasswordFieldToggleAttributesOptions {
  readonly revealed: boolean
  readonly controls?: string | undefined
}

type PasswordFieldAttributeRecord = Readonly<Record<string, string | undefined>>

const defaultConcealTriggers: readonly PasswordConcealTrigger[] = Object.freeze(['submit', 'reset', 'pagehide'])
const concealTriggers: readonly PasswordConcealTrigger[] = Object.freeze(['submit', 'reset', 'pagehide', 'blur'])

/** Attributes the connection projects on the input, for server rendering and hydration. */
export function getPasswordFieldInputAttributes(options: PasswordFieldInputAttributesOptions = {}): PasswordFieldAttributeRecord {
  return Object.freeze({
    type: options.revealed === true ? 'text' : 'password',
    spellcheck: 'false',
    autocapitalize: 'off',
    autocorrect: 'off',
  })
}

/** Attributes of the reveal button. Pressed means the password is shown; its label never changes. */
export function getPasswordFieldToggleAttributes(options: PasswordFieldToggleAttributesOptions): PasswordFieldAttributeRecord {
  return Object.freeze({
    type: 'button',
    'aria-pressed': String(options.revealed),
    'aria-controls': options.controls,
  })
}

/** Press the toggle with a pointer without moving focus or the selection out of the input. */
export function holdPasswordFieldFocus(event: Event): void {
  event.preventDefault()
}

export function connectPasswordField(options: PasswordFieldOptions): PasswordFieldConnection {
  return new DOMPasswordField(options)
}

class DOMPasswordField implements PasswordFieldConnection, EventListenerObject {
  readonly #input: HTMLInputElement
  readonly #options: PasswordFieldOptions
  readonly #controlled: boolean
  readonly #formEvents: Node
  readonly #window: Window | null
  readonly #original: string
  // The conceal triggers that currently have a listener.
  #triggers: ReadonlySet<PasswordConcealTrigger> = new Set()
  #disabled: boolean
  #revealed: boolean
  #composing = false
  #connected = true

  public constructor(options: PasswordFieldOptions) {
    const input = options.input
    this.#input = input
    this.#options = options
    this.#controlled = options.revealed !== undefined
    this.#revealed = options.revealed ?? options.defaultRevealed ?? false
    this.#disabled = options.disabled === true
    if (this.#disabled && !this.#controlled) this.#revealed = false
    this.#formEvents = formEventRoot(input)
    this.#window = input.ownerDocument.defaultView
    this.#original = input.type
    input.spellcheck = false
    input.setAttribute('autocapitalize', 'off')
    input.setAttribute('autocorrect', 'off')
    input.addEventListener('compositionstart', this)
    input.addEventListener('compositionend', this)
    this.#listenTo(options.concealOn ?? defaultConcealTriggers)
    this.#apply()
  }

  public getRevealed(): boolean {
    return this.#revealed && !this.#disabled
  }

  public configure(configuration: PasswordFieldConfiguration): void {
    if (!this.#connected) return
    if ('concealOn' in configuration) this.#listenTo(configuration.concealOn ?? defaultConcealTriggers)
    if (!('disabled' in configuration) || (configuration.disabled === true) === this.#disabled) return
    this.#disabled = configuration.disabled === true
    // A disabled field is concealed; the change is announced and not undone when the field is enabled again.
    if (this.#disabled) this.#conceal('disabled')
    this.#apply()
  }

  public setRevealed(revealed: boolean): boolean {
    return this.#request(revealed, 'controlled')
  }

  public toggle(): boolean {
    return this.#request(!this.getRevealed(), 'toggle')
  }

  public syncControlledValues(values: PasswordFieldControlledValues): void {
    if (!this.#controlled || !this.#connected) return
    this.#revealed = values.revealed
    this.#apply()
  }

  public disconnect(): void {
    if (!this.#connected) return
    this.#connected = false
    const input = this.#input
    input.removeEventListener('compositionstart', this)
    input.removeEventListener('compositionend', this)
    this.#listenTo([])
    this.#composing = false
    this.#setType(this.#original)
  }

  public handleEvent(event: Event): void {
    switch (event.type) {
      case 'compositionstart': this.#composing = true; return
      case 'compositionend':
        this.#composing = false
        queueMicrotask(() => { if (this.#connected && !this.#composing) this.#apply() })
        return
      case 'blur':
      case 'pagehide': this.#conceal(event.type); return
      default:
        // The capture listeners see every form around them; only this input's form conceals it.
        if (event.target === this.#input.form) this.#conceal(event.type as PasswordConcealTrigger)
    }
  }

  #request(next: boolean, trigger: PasswordRevealTrigger): boolean {
    if (!this.#connected || next && this.#disabled) return false
    if (next === this.#revealed) return true
    if (!this.#controlled) {
      this.#revealed = next
      this.#apply()
    }
    this.#options.onRevealedChange?.(next, Object.freeze({ trigger }))
    return true
  }

  #conceal(trigger: PasswordConcealTrigger | 'disabled'): void {
    if (this.#revealed) this.#request(false, trigger)
  }

  /** Install the listeners of the wanted triggers and remove those of the others. */
  #listenTo(wanted: readonly PasswordConcealTrigger[]): void {
    const next = new Set(wanted)
    for (const trigger of concealTriggers) {
      if (next.has(trigger) === this.#triggers.has(trigger)) continue
      // Form events are seen in the capture phase above the form; blur and pagehide have one target each.
      const target: EventTarget | null = trigger === 'blur' ? this.#input : trigger === 'pagehide' ? this.#window : this.#formEvents
      const capture = trigger === 'submit' || trigger === 'reset'
      if (next.has(trigger)) target?.addEventListener(trigger, this, capture)
      else target?.removeEventListener(trigger, this, capture)
    }
    this.#triggers = next
  }

  #apply(): void {
    this.#setType(this.getRevealed() ? 'text' : 'password')
  }

  /** Swap the control type, then restore the caret and selection if the engine moved them. */
  #setType(type: string): void {
    const input = this.#input
    if (input.type === type || this.#composing) return
    const { selectionStart: start, selectionEnd: end, selectionDirection: direction } = input
    input.type = type
    if (start !== null && end !== null
      && (input.selectionStart !== start || input.selectionEnd !== end || input.selectionDirection !== direction)) {
      input.setSelectionRange(start, end, direction ?? undefined)
    }
  }
}
