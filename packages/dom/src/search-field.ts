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

export interface SearchFieldConnection {
  /** Request a search for the settled text now; false while the field is composing. */
  submit(): boolean
  /** Empty the field and request the empty query when a different query was last requested. */
  clear(): boolean
  disconnect(): void
}

export function connectSearchField(options: SearchFieldOptions): SearchFieldConnection {
  return new DOMSearchField(options)
}

class DOMSearchField implements SearchFieldConnection, EventListenerObject {
  readonly #options: SearchFieldOptions
  readonly #delay: number | undefined
  #last: string
  #timer: ReturnType<typeof setTimeout> | null = null
  #connected = true

  public constructor(options: SearchFieldOptions) {
    this.#options = options
    this.#delay = options.debounce !== undefined && options.debounce >= 0 ? options.debounce : undefined
    this.#last = options.getText() ?? options.element.value
    options.element.addEventListener('keydown', this)
    if (this.#delay !== undefined) {
      options.element.addEventListener('input', this)
      options.element.addEventListener('compositionend', this)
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
      else if (key.key === 'Escape') cancelDraftOnEscape(key, this.#options.element.value.length > 0, () => this.clear())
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
