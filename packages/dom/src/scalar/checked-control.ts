/** Checkboxes, switches and toggle buttons: an element that a click switches. */
import type { Result } from '@sectile/core'
import { attemptAll, ControllerView } from '@sectile/core/adapter-runtime'
import type { InteractionState } from '@sectile/core/interaction'
import type { RevisionResult, RevisionSnapshot } from '@sectile/core/revision'

export interface DOMCheckedControl<State, Event, Value> {
  getSnapshot(): RevisionSnapshot<State>
  syncControlledValue(value: Value): Result<RevisionSnapshot<State>>
  handleEvent(event: Event): boolean
  updateAttributes(): void
  disconnect(): void
}
/** The part that Core's controllers of these controls have in common. */
interface CheckedController<State, Event, Value> {
  getSnapshot(): RevisionSnapshot<State>
  getInteraction(): InteractionState
  follow(listener: () => void): () => void
  syncControlledValue(value: Value): Result<RevisionSnapshot<State>>
  handleEvent(event: Event): RevisionResult<State, unknown>
}
type Checked = boolean | 'mixed'
export interface DOMCheckedControlOptions<State> {
  readonly element: HTMLElement
  readonly role?: string
  readonly attribute: 'aria-checked' | 'aria-pressed'
  readonly read: (state: State) => Checked
  readonly supportsReadOnly?: boolean
  readonly onUpdate: (() => void) | undefined
}
export interface CheckedControlAttributes {
  readonly role: string | undefined
  readonly 'aria-checked'?: string
  readonly 'aria-pressed'?: string
  readonly 'aria-disabled': string | undefined
  readonly 'aria-readonly': string | undefined
  readonly 'data-state': string
  readonly 'data-disabled': string | undefined
  readonly 'data-readonly': string | undefined
  readonly disabled: boolean | undefined
  readonly readOnly: boolean | undefined
}

export function getCheckedControlAttributes(options: {
  readonly role?: string | undefined
  readonly attribute: 'aria-checked' | 'aria-pressed'
  readonly value: Checked
  readonly disabled?: boolean | undefined
  readonly readOnly?: boolean | undefined
  readonly supportsReadOnly?: boolean | undefined
  readonly native?: boolean | undefined
  readonly nativeReadOnly?: boolean
  /** An `input[type=checkbox]` host exposes checked state and its checkbox role natively. */
  readonly nativeCheckbox?: boolean
}): CheckedControlAttributes {
  const { role, attribute, value, disabled = false, readOnly = false, supportsReadOnly = false, nativeCheckbox = false } = options
  return Object.freeze({
    // `switch` remains an allowed role override of a native checkbox.
    role: nativeCheckbox && role === 'checkbox' ? undefined : role,
    ...(attribute === 'aria-checked'
      ? nativeCheckbox ? {} : { 'aria-checked': String(value) }
      : { 'aria-pressed': String(value) }),
    'aria-disabled': disabled ? 'true' : undefined,
    'aria-readonly': supportsReadOnly && readOnly ? 'true' : undefined,
    'data-state': value === 'mixed' ? 'indeterminate' : value ? 'checked' : 'unchecked',
    'data-disabled': disabled ? '' : undefined,
    'data-readonly': readOnly ? '' : undefined,
    disabled: options.native === true ? disabled : undefined,
    readOnly: options.nativeReadOnly === true && supportsReadOnly ? readOnly : undefined,
  })
}

/** Lets a click on the element switch what the controller holds, and shows it there. */
export function connectCheckedControl<State, Event, Value>(
  created: Result<CheckedController<State, Event | 'toggle', Value>>,
  options: DOMCheckedControlOptions<State>,
): Result<DOMCheckedControl<State, Event | 'toggle', Value>> {
  return created.ok ? { ok: true, value: new DOMCheckedControlImpl(options, created.value) } : created
}

class DOMCheckedControlImpl<State, Event, Value> implements DOMCheckedControl<State, Event | 'toggle', Value> {
  readonly #options: DOMCheckedControlOptions<State>
  readonly #controller: CheckedController<State, Event | 'toggle', Value>
  readonly #click: () => void
  readonly #nativeCheckbox: boolean
  readonly #view: ControllerView
  /** True while the change that the browser has already made to a native checkbox is told. */
  #switched = false

  public constructor(options: DOMCheckedControlOptions<State>, controller: CheckedController<State, Event | 'toggle', Value>) {
    this.#options = options
    this.#controller = controller
    this.#click = (): void => {
      this.#switched = this.#nativeCheckbox
      try { this.handleEvent('toggle') } finally { this.#switched = false }
    }
    const element = options.element as HTMLElement & { readonly type?: unknown }
    this.#nativeCheckbox = element.localName === 'input' && element.namespaceURI === 'http://www.w3.org/1999/xhtml' && element.type === 'checkbox'
    this.#view = new ControllerView(controller, () => { this.#project(!this.#switched) }, options.onUpdate)
    options.element.addEventListener('click', this.#click)
    this.updateAttributes()
  }

  public getSnapshot(): RevisionSnapshot<State> { return this.#controller.getSnapshot() }

  public syncControlledValue(value: Value): Result<RevisionSnapshot<State>> {
    return this.#view.run(() => this.#controller.syncControlledValue(value))
  }

  public handleEvent(event: Event | 'toggle'): boolean {
    return this.#view.run(() => {
      let accepted = false
      attemptAll((attempt) => {
        attempt(() => { accepted = this.#controller.handleEvent(event).ok })
        // The browser has switched a native checkbox before the click, also one whose change is refused.
        attempt(() => { this.updateAttributes() })
      })
      return accepted
    })
  }

  public updateAttributes(): void { this.#project(true) }

  /** The application reads from a native checkbox what the browser made of it, until the change is told. */
  #project(native: boolean): void {
    const { element, role, attribute, read, supportsReadOnly } = this.#options
    const value = read(this.#controller.getSnapshot().state)
    applyCheckedControlAttributes(element, getCheckedControlAttributes({
      role, attribute, value, supportsReadOnly,
      ...this.#controller.getInteraction(),
      native: true,
      nativeReadOnly: true,
      nativeCheckbox: this.#nativeCheckbox,
    }))
    if (native && this.#nativeCheckbox && attribute === 'aria-checked') {
      // Native checked state replaces aria-checked, so it always mirrors the canonical value.
      const input = element as HTMLInputElement
      input.checked = value === true
      input.indeterminate = value === 'mixed'
    }
  }

  public disconnect(): void {
    this.#view.disconnect()
    this.#options.element.removeEventListener('click', this.#click)
  }
}

function applyCheckedControlAttributes(element: HTMLElement, attributes: CheckedControlAttributes): void {
  setOptionalAttribute(element, 'role', attributes.role)
  setOptionalAttribute(element, 'aria-checked', attributes['aria-checked'])
  setOptionalAttribute(element, 'aria-pressed', attributes['aria-pressed'])
  setOptionalAttribute(element, 'aria-disabled', attributes['aria-disabled'])
  setOptionalAttribute(element, 'aria-readonly', attributes['aria-readonly'])
  setOptionalAttribute(element, 'data-state', attributes['data-state'])
  setOptionalAttribute(element, 'data-disabled', attributes['data-disabled'])
  setOptionalAttribute(element, 'data-readonly', attributes['data-readonly'])
  if (attributes.disabled !== undefined && 'disabled' in element) {
    (element as HTMLButtonElement).disabled = attributes.disabled
  }
  if (attributes.readOnly !== undefined && 'readOnly' in element) {
    (element as HTMLInputElement).readOnly = attributes.readOnly
  }
}

function setOptionalAttribute(element: HTMLElement, name: string, value: string | undefined): void {
  if (value === undefined) (element as Partial<HTMLElement>).removeAttribute?.(name)
  else element.setAttribute(name, value)
}
