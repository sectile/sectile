/** The typed text of a field whose state keeps it as a draft. An input method or an owner may still be at work on it. */
import type { ConnectionListeners } from '../internal/connection-listeners.js'
import { writeFieldText } from './controlled-input.js'

export interface DraftTextOptions {
  /** The text that the state has for the field. */
  readonly text: () => string
  /** Tells the state of a text that a person or the browser has just put in the field. */
  readonly type: (text: string) => void
}

export class DraftText {
  readonly #input: HTMLInputElement
  readonly #options: DraftTextOptions
  #active = true
  #composing = false
  /** The text that the field and the state last agreed on. Another one in the field has yet to be heard. */
  #heard: string
  /** Whether the owner has yet to answer to the text that was typed. */
  #answering = false

  public constructor(listeners: ConnectionListeners, input: HTMLInputElement, options: DraftTextOptions) {
    this.#input = input
    this.#options = options
    this.#heard = input.value
    listeners.add(input, 'input', (event) => { if (!this.#composing && !(event as InputEvent).isComposing) this.#read() })
    listeners.add(input, 'compositionstart', () => { this.#composing = true })
    listeners.add(input, 'compositionend', () => {
      this.#composing = false
      this.#read()
    })
  }

  /** Whether an input method has the text now. */
  public get composing(): boolean { return this.#composing }

  /** Ends the wait for an answer, so the field shows at once what became of its text. */
  public settle(): void { this.#answering = false }

  public project(): void {
    const input = this.#input, text = this.#options.text()
    if (this.#composing || this.#answering) return
    if (input.value !== this.#heard && text === this.#heard) return
    writeFieldText(input, text)
    this.#heard = text
  }

  /** Shows the text of the state after something else wrote to the field. */
  public refresh(): void {
    this.#heard = this.#input.value
    this.project()
  }

  public disconnect(): void { this.#active = false }

  #read(): void {
    const { value } = this.#input
    // Some browsers tell of the end of a composition twice.
    if (value === this.#heard && value === this.#options.text()) return
    this.#heard = value
    this.#answering = true
    try { this.#options.type(value) }
    finally {
      // An owner renders in a microtask that was asked for before this one.
      queueMicrotask(() => {
        this.#answering = false
        if (this.#active) this.project()
      })
    }
  }
}
