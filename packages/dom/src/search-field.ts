import { cancelDraftOnEscape } from './text/draft-settlement.js'

export type SearchReason = 'enter' | 'debounce' | 'clear'

export interface SearchDetails {
  readonly reason: SearchReason
}

export interface SearchFieldOptions {
  readonly element: HTMLInputElement
  /** The settled text of the field; null while it is composing or unsettled. */
  readonly getText: () => string | null
  /** Empty the field through its text owner; false when the owner refuses. */
  readonly clearText: () => boolean
  /** Milliseconds of quiet before a debounced request; no debounced request when absent. */
  readonly debounce?: number
  readonly onSearch: (query: string, details: SearchDetails) => void
}

export type SearchFieldSearchHandler = SearchFieldOptions['onSearch']

/** Options a connection accepts after it was created. A key that is present replaces the option; an absent key keeps it. */
export interface SearchFieldConfiguration {
  /** Milliseconds of quiet before a debounced request; absent turns debounced requests off. */
  readonly debounce?: number | undefined
}

export interface SearchFieldConnection {
  /** Request a search for the settled text now; false while the field is composing. */
  submit(): boolean
  /** Empty the field and request the empty query when a different query was last requested. */
  clear(): boolean
  /**
   * Replace the debounce without a new connection. The last requested query stays, and a pending request keeps
   * its place unless debounced requests are turned off.
   */
  configure(configuration: SearchFieldConfiguration): void
  disconnect(): void
}

export function connectSearchField(options: SearchFieldOptions): SearchFieldConnection {
  return new DOMSearchField(options)
}

class DOMSearchField implements SearchFieldConnection, EventListenerObject {
  readonly #options: SearchFieldOptions
  #delay: number | undefined
  #last: string
  #timer: ReturnType<typeof setTimeout> | null = null
  #connected = true

  public constructor(options: SearchFieldOptions) {
    this.#options = options
    this.#delay = validDelay(options.debounce)
    this.#last = options.getText() ?? options.element.value
    options.element.addEventListener('keydown', this)
    if (this.#delay !== undefined) this.#listenToInput(true)
  }

  public configure(configuration: SearchFieldConfiguration): void {
    if (!this.#connected || !('debounce' in configuration)) return
    const next = validDelay(configuration.debounce)
    const previous = this.#delay
    this.#delay = next
    if (previous === undefined && next !== undefined) this.#listenToInput(true)
    else if (previous !== undefined && next === undefined) {
      this.#cancel()
      this.#listenToInput(false)
    }
  }

  public submit(): boolean {
    const text = this.#options.getText()
    if (text === null || !this.#connected) return false
    this.#cancel()
    this.#emit(text, 'enter')
    return true
  }

  public clear(): boolean {
    const text = this.#options.getText()
    if (text === null || !this.#connected) return false
    if (text.length > 0 && !this.#options.clearText()) return false
    this.#cancel()
    if (this.#last.length > 0) this.#emit('', 'clear')
    return true
  }

  public disconnect(): void {
    if (!this.#connected) return
    this.#connected = false
    this.#cancel()
    const element = this.#options.element
    element.removeEventListener('keydown', this)
    element.removeEventListener('input', this)
    element.removeEventListener('compositionend', this)
  }

  public handleEvent(event: Event): void {
    if (event.type === 'keydown') {
      const key = event as KeyboardEvent
      if (key.defaultPrevented || key.isComposing) return
      // Enter keeps its native submission of an enclosing form.
      if (key.key === 'Enter') this.submit()
      else if (key.key === 'Escape') {
        // A field that cannot be emptied leaves Escape to the enclosing layer.
        const element = this.#options.element
        cancelDraftOnEscape(key, element.value.length > 0 && !element.readOnly && !element.disabled, () => this.clear())
      }
      return
    }
    this.#cancel()
    this.#timer = setTimeout(this.#settle, this.#delay)
  }

  readonly #settle = (): void => {
    this.#timer = null
    // While the field composes there is no settled text; composition end restarts the wait.
    const text = this.#options.getText()
    if (text !== null && text !== this.#last) this.#emit(text, 'debounce')
  }

  #listenToInput(on: boolean): void {
    const element = this.#options.element
    if (on) {
      element.addEventListener('input', this)
      element.addEventListener('compositionend', this)
    } else {
      element.removeEventListener('input', this)
      element.removeEventListener('compositionend', this)
    }
  }

  #emit(query: string, reason: SearchReason): void {
    this.#last = query
    this.#options.onSearch(query, Object.freeze({ reason }))
  }

  #cancel(): void {
    if (this.#timer === null) return
    clearTimeout(this.#timer)
    this.#timer = null
  }
}

function validDelay(debounce: number | undefined): number | undefined {
  return debounce !== undefined && debounce >= 0 ? debounce : undefined
}
