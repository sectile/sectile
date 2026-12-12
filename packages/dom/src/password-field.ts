export type PasswordConcealTrigger = 'submit' | 'reset' | 'pagehide' | 'blur'
export type PasswordRevealTrigger = 'toggle' | PasswordConcealTrigger | 'controlled'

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

export interface PasswordFieldConnection {
  /** The displayed state: a disabled field is always concealed. */
  getRevealed(): boolean
  /** False when a disabled field is asked to reveal. A change during IME composition is applied when it ends. */
  setRevealed(revealed: boolean): boolean
  toggle(): boolean
  syncControlledValues(values: PasswordFieldControlledValues): void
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
  readonly #triggers: ReadonlySet<PasswordConcealTrigger>
  readonly #document: Document
  readonly #window: Window | null
  readonly #original: string
  #revealed: boolean
  #composing = false
  #connected = true

  public constructor(options: PasswordFieldOptions) {
    const input = options.input
    this.#input = input
    this.#options = options
    this.#controlled = options.revealed !== undefined
    this.#revealed = options.revealed ?? options.defaultRevealed ?? false
    if (options.disabled === true && !this.#controlled) this.#revealed = false
    this.#triggers = new Set(options.concealOn ?? defaultConcealTriggers)
    this.#document = input.ownerDocument
    this.#window = this.#document.defaultView
    this.#original = input.type
    input.spellcheck = false
    input.setAttribute('autocapitalize', 'off')
    input.setAttribute('autocorrect', 'off')
    input.addEventListener('compositionstart', this)
    input.addEventListener('compositionend', this)
    if (this.#triggers.has('blur')) input.addEventListener('blur', this)
    if (this.#triggers.has('submit')) this.#document.addEventListener('submit', this, true)
    if (this.#triggers.has('reset')) this.#document.addEventListener('reset', this, true)
    if (this.#triggers.has('pagehide')) this.#window?.addEventListener('pagehide', this)
    this.#apply()
  }

  public getRevealed(): boolean {
    return this.#revealed && this.#options.disabled !== true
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
    input.removeEventListener('blur', this)
    this.#document.removeEventListener('submit', this, true)
    this.#document.removeEventListener('reset', this, true)
    this.#window?.removeEventListener('pagehide', this)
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
        // The capture listeners see every form of the document; only this input's form conceals it.
        if (event.target === this.#input.form) this.#conceal(event.type as PasswordConcealTrigger)
    }
  }

  #request(next: boolean, trigger: PasswordRevealTrigger): boolean {
    if (!this.#connected || next && this.#options.disabled === true) return false
    if (next === this.#revealed) return true
    if (!this.#controlled) {
      this.#revealed = next
      this.#apply()
    }
    this.#options.onRevealedChange?.(next, Object.freeze({ trigger }))
    return true
  }

  #conceal(trigger: PasswordConcealTrigger): void {
    if (this.#revealed) this.#request(false, trigger)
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
