export type TextFieldIssue =
  | 'missing'
  | 'type-mismatch'
  | 'scheme-not-allowed'
  | 'too-short'
  | 'too-long'
  | 'pattern-mismatch'
  | 'invalid-format'

export interface TextIssueDetails {
  readonly minLength?: number
  readonly maxLength?: number
  readonly schemes?: readonly string[]
}

export interface TextValidityOptions {
  readonly element: HTMLInputElement
  /** Lower-case URL schemes a `url` input accepts. Defaults to http and https. */
  readonly schemes?: readonly string[]
  /** The localized text of an issue. Without it only issues the platform does not report get a placeholder text. */
  readonly message?: (issue: TextFieldIssue, details: TextIssueDetails) => string
  readonly onIssueChange?: (issue: TextFieldIssue | null) => void
}

export type TextIssueChangeHandler = NonNullable<TextValidityOptions['onIssueChange']>

export interface TextValidityConnection {
  getIssue(): TextFieldIssue | null
  /**
   * Read the platform state again, for example after `required`, a length bound or the value changed.
   * A host-supplied issue is kept until the next call that names one; `null` clears it.
   */
  refresh(hostIssue?: TextFieldIssue | null): void
  disconnect(): void
}

const defaultSchemes: readonly string[] = Object.freeze(['http', 'https'])

/**
 * Map the platform `ValidityState` of a text input to one issue code, plant the localized message with
 * `setCustomValidity` so native collection and the browser bubble show it, and add the URL scheme allow-list.
 */
export function connectTextValidity(options: TextValidityOptions): TextValidityConnection {
  return new DOMTextValidity(options)
}

class DOMTextValidity implements TextValidityConnection, EventListenerObject {
  readonly #options: TextValidityOptions
  #issue: TextFieldIssue | null = null
  #hostIssue: TextFieldIssue | null = null
  #message = ''
  #connected = true

  public constructor(options: TextValidityOptions) {
    this.#options = options
    options.element.addEventListener('input', this)
    options.element.addEventListener('change', this)
    this.#update(false)
  }

  public getIssue(): TextFieldIssue | null {
    return this.#issue
  }

  public refresh(hostIssue?: TextFieldIssue | null): void {
    if (hostIssue !== undefined) this.#hostIssue = hostIssue
    if (this.#connected) this.#update(true)
  }

  public disconnect(): void {
    if (!this.#connected) return
    this.#connected = false
    this.#options.element.removeEventListener('input', this)
    this.#options.element.removeEventListener('change', this)
    if (this.#message.length > 0) this.#options.element.setCustomValidity('')
    this.#message = ''
  }

  public handleEvent(): void {
    this.#update(true)
  }

  #update(notify: boolean): void {
    const issue = this.#detect()
    // A platform-reported issue keeps the browser's own text when no message is supplied; the others
    // exist only here, so they need some text or the control would stay valid.
    let message = ''
    if (issue !== null) {
      message = this.#options.message?.(issue, this.#details()) ?? ''
      if (message.length === 0 && !platformIssues.has(issue)) message = issue
    }
    if (message !== this.#message) {
      this.#message = message
      this.#options.element.setCustomValidity(message)
    }
    if (issue === this.#issue) return
    this.#issue = issue
    if (notify) this.#options.onIssueChange?.(issue)
  }

  #detect(): TextFieldIssue | null {
    const element = this.#options.element
    const validity = element.validity
    if (validity.valueMissing) return 'missing'
    if (validity.typeMismatch) return 'type-mismatch'
    if (element.type === 'url' && element.value.length > 0 && !schemeAllowed(element.value, this.#options.schemes ?? defaultSchemes)) return 'scheme-not-allowed'
    if (validity.tooShort) return 'too-short'
    if (validity.tooLong) return 'too-long'
    if (validity.patternMismatch) return 'pattern-mismatch'
    return this.#hostIssue
  }

  #details(): TextIssueDetails {
    const element = this.#options.element
    return Object.freeze({
      ...(element.minLength >= 0 ? { minLength: element.minLength } : {}),
      ...(element.maxLength >= 0 ? { maxLength: element.maxLength } : {}),
      ...(element.type === 'url' ? { schemes: this.#options.schemes ?? defaultSchemes } : {}),
    })
  }
}

const platformIssues: ReadonlySet<TextFieldIssue> = new Set(['missing', 'type-mismatch', 'too-short', 'too-long', 'pattern-mismatch'])

/** Compare the text before its first colon with an allow-list, ignoring ASCII case, without parsing or allocating. */
function schemeAllowed(value: string, schemes: readonly string[]): boolean {
  const end = value.indexOf(':')
  if (end <= 0) return false
  for (const scheme of schemes) {
    if (scheme.length !== end) continue
    let index = 0
    while (index < end) {
      const code = value.charCodeAt(index)
      if ((code >= 65 && code <= 90 ? code + 32 : code) !== scheme.charCodeAt(index)) break
      index += 1
    }
    if (index === end) return true
  }
  return false
}
