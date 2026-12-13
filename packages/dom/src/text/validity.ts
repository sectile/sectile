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

/** Options a connection accepts after it was created. A key that is present replaces the option; an absent key keeps it. */
export interface TextValidityConfiguration {
  readonly schemes?: readonly string[] | undefined
  readonly message?: TextValidityOptions['message'] | undefined
}

export interface TextValidityConnection {
  getIssue(): TextFieldIssue | null
  /**
   * Read the platform state again, for example after `required`, a length bound or the value changed.
   * A host-supplied issue is kept until the next call that names one; `null` clears it.
   */
  refresh(hostIssue?: TextFieldIssue | null): void
  /**
   * Replace the scheme allow-list or the message function without reconnecting, then read the platform again and
   * ask for the message again. A changed issue is reported. The state of the connection is kept.
   */
  configure(configuration: TextValidityConfiguration): void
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
  #schemes: readonly string[] | undefined
  #localize: TextValidityOptions['message']
  #issue: TextFieldIssue | null = null
  #hostIssue: TextFieldIssue | null = null
  #message = ''
  // The details the current message was asked for. While the issue and these details stay the same the message
  // function is not asked again, so a keystroke inside one issue allocates nothing.
  #localized: TextIssueDetails | null = null
  #details: TextIssueDetails | null = null
  #detailsMin = -1
  #detailsMax = -1
  #detailsSchemes: readonly string[] | undefined
  #connected = true

  public constructor(options: TextValidityOptions) {
    this.#options = options
    this.#schemes = options.schemes
    this.#localize = options.message
    options.element.addEventListener('input', this)
    options.element.addEventListener('change', this)
    this.#update(false, false)
  }

  public getIssue(): TextFieldIssue | null {
    return this.#issue
  }

  public refresh(hostIssue?: TextFieldIssue | null): void {
    if (hostIssue !== undefined) this.#hostIssue = hostIssue
    if (this.#connected) this.#update(true, false)
  }

  public configure(configuration: TextValidityConfiguration): void {
    if ('schemes' in configuration) this.#schemes = configuration.schemes
    if ('message' in configuration) this.#localize = configuration.message
    if (this.#connected) this.#update(true, true)
  }

  public disconnect(): void {
    if (!this.#connected) return
    this.#connected = false
    this.#options.element.removeEventListener('input', this)
    this.#options.element.removeEventListener('change', this)
    if (this.#message.length > 0) this.#options.element.setCustomValidity('')
    this.#message = ''
    this.#localized = null
  }

  public handleEvent(): void {
    this.#update(true, false)
  }

  #update(notify: boolean, relocalize: boolean): void {
    const issue = this.#detect()
    if (issue === null) this.#plant('')
    else {
      const details = this.#detailsOf()
      if (relocalize || issue !== this.#issue || details !== this.#localized) {
        this.#localized = details
        // A platform-reported issue keeps the browser's own text when no message is supplied; the others
        // exist only here, so they need some text or the control would stay valid.
        let message = this.#localize?.(issue, details) ?? ''
        if (message.length === 0 && !platformIssues.has(issue)) message = issue
        this.#plant(message)
      }
    }
    if (issue === this.#issue) return
    this.#issue = issue
    if (notify) this.#options.onIssueChange?.(issue)
  }

  #plant(message: string): void {
    if (message === this.#message) return
    this.#message = message
    this.#options.element.setCustomValidity(message)
  }

  #detect(): TextFieldIssue | null {
    const element = this.#options.element
    const validity = element.validity
    if (validity.valueMissing) return 'missing'
    if (validity.typeMismatch) return 'type-mismatch'
    if (element.type === 'url' && element.value.length > 0 && !schemeAllowed(element.value, this.#schemes ?? defaultSchemes)) return 'scheme-not-allowed'
    if (validity.tooShort) return 'too-short'
    if (validity.tooLong) return 'too-long'
    if (validity.patternMismatch) return 'pattern-mismatch'
    return this.#hostIssue
  }

  /** The frozen details of the element's bounds, rebuilt only when a bound or the allow-list changed. */
  #detailsOf(): TextIssueDetails {
    const element = this.#options.element
    const min = element.minLength
    const max = element.maxLength
    const schemes = element.type === 'url' ? this.#schemes ?? defaultSchemes : undefined
    const cached = this.#details
    if (cached !== null && min === this.#detailsMin && max === this.#detailsMax && schemes === this.#detailsSchemes) return cached
    const next: { minLength?: number; maxLength?: number; schemes?: readonly string[] } = {}
    if (min >= 0) next.minLength = min
    if (max >= 0) next.maxLength = max
    if (schemes !== undefined) next.schemes = schemes
    this.#detailsMin = min
    this.#detailsMax = max
    this.#detailsSchemes = schemes
    return this.#details = Object.freeze(next)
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
