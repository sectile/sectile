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
  /**
   * A fixed URL scheme. The element then holds the address without `scheme://`, is checked as the composed URL, and
   * submits the composed URL with its form. The allow-list defaults to this scheme.
   */
  readonly scheme?: string | undefined
  /** The localized text of an issue. Without it only issues the platform does not report get a placeholder text. */
  readonly message?: (issue: TextFieldIssue, details: TextIssueDetails) => string
  readonly onIssueChange?: (issue: TextFieldIssue | null) => void
}

export type TextIssueChangeHandler = NonNullable<TextValidityOptions['onIssueChange']>

/** Options a connection accepts after it was created. A key that is present replaces the option; an absent key keeps it. */
export interface TextValidityConfiguration {
  readonly schemes?: readonly string[] | undefined
  readonly scheme?: string | undefined
  readonly message?: TextValidityOptions['message'] | undefined
}

/**
 * The full URL for the text typed after a fixed scheme. Surrounding spaces are dropped as a `url` input drops them,
 * a repeated `scheme://` is absorbed once, another scheme is kept so it can be reported, and no address stays empty.
 */
export function composeSchemeURL(text: string, scheme: string): string {
  const rest = stripScheme(text.trim(), scheme)
  if (rest.length === 0) return ''
  return authority.test(rest) ? rest : `${scheme}://${rest}`
}

/** The text a field with a fixed scheme shows for a URL: the URL without its `scheme://`, if it has that one. */
export function stripScheme(url: string, scheme: string): string {
  const length = scheme.length + 3
  return url.slice(0, length).toLowerCase() === `${scheme.toLowerCase()}://` ? url.slice(length) : url
}

const authority = /^[a-z][a-z0-9+.-]*:\/\//iu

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
  #scheme: string | undefined
  // The allow-list of a fixed scheme without an explicit one, kept so its details are not rebuilt on every keystroke.
  #ownSchemes: readonly string[] | undefined
  // Where the `formdata` listener sits while a scheme is set; the event bubbles from the form to its tree.
  #submissionRoot: Node | null = null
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
    this.#setScheme(options.scheme)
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
    if (!this.#connected) return
    if ('scheme' in configuration) this.#setScheme(configuration.scheme)
    this.#update(true, true)
  }

  public disconnect(): void {
    if (!this.#connected) return
    this.#connected = false
    this.#options.element.removeEventListener('input', this)
    this.#options.element.removeEventListener('change', this)
    this.#setScheme(undefined)
    if (this.#message.length > 0) this.#options.element.setCustomValidity('')
    this.#message = ''
    this.#localized = null
  }

  public handleEvent(event: Event): void {
    if (event.type === 'formdata') this.#submit(event as FormDataEvent)
    else this.#update(true, false)
  }

  #setScheme(scheme: string | undefined): void {
    if (scheme !== this.#scheme) {
      this.#scheme = scheme
      this.#ownSchemes = scheme === undefined ? undefined : Object.freeze([scheme.toLowerCase()])
    }
    const root = scheme === undefined ? null : this.#options.element.getRootNode()
    if (root === this.#submissionRoot) return
    this.#submissionRoot?.removeEventListener('formdata', this)
    this.#submissionRoot = root
    root?.addEventListener('formdata', this)
  }

  /** Replace this element's own entry with the composed URL. A name shared by several entries is left alone. */
  #submit(event: FormDataEvent): void {
    const element = this.#options.element
    const name = element.name
    if (this.#scheme === undefined || name.length === 0 || event.target !== element.form) return
    if (element.disabled || event.formData.getAll(name).length !== 1) return
    event.formData.set(name, composeSchemeURL(element.value, this.#scheme))
  }

  #allowed(): readonly string[] {
    return this.#schemes ?? this.#ownSchemes ?? defaultSchemes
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
        // With a fixed scheme the platform cannot see the URL, so it reports no type mismatch of its own.
        if (message.length === 0 && (!platformIssues.has(issue) || (issue === 'type-mismatch' && this.#scheme !== undefined))) message = issue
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
    if (this.#scheme !== undefined) {
      const url = composeSchemeURL(element.value, this.#scheme)
      if (url.length === 0) {
        if (element.required) return 'missing'
      } else if (!parses(url)) return 'type-mismatch'
      else if (!schemeAllowed(url, this.#allowed())) return 'scheme-not-allowed'
    } else if (element.type === 'url' && element.value.length > 0 && !schemeAllowed(element.value, this.#allowed())) return 'scheme-not-allowed'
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
    const schemes = element.type === 'url' || this.#scheme !== undefined ? this.#allowed() : undefined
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

/** Whether the platform URL parser accepts the text; `URL.canParse` is newer than the browser floor. */
function parses(url: string): boolean {
  try {
    new URL(url)
    return true
  } catch {
    return false
  }
}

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
