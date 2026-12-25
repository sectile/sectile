import type { Result } from '@sectile/core'
import type { InteractionStateInput } from '@sectile/core/interaction'
import type { MachineUpdate, RevisionSnapshot } from '@sectile/core/revision'
import {
  attemptAll,
  ControllerView,
  createControlledComponentController,
  type ControlledComponentController,
} from '@sectile/core/adapter-runtime'

export interface DOMCheckedControl<State, Event, Value> {
  getSnapshot(): RevisionSnapshot<State>
  syncControlledValue(value: Value): Result<RevisionSnapshot<State>>
  handleEvent(event: Event): boolean
  updateAttributes(): void
  disconnect(): void
}
export interface CheckedControlController<State, Event, Value> {
  getSnapshot(): RevisionSnapshot<State>
  /** Runs the listener for every new state, before the application hears of the change. Returns the way to stop it. */
  follow(listener: () => void): () => void
  syncControlledValue(value: Value): Result<RevisionSnapshot<State>>
  handleEvent(event: Event): boolean
}
export interface CheckedControlControllerOptions<State, Event, Command extends object, Value> {
  readonly controlled: boolean
  readonly initial: Result<State>
  readonly reducer: (state: State, event: Event) => Result<MachineUpdate<State, Command>>
  readonly create: (value: Value) => Result<State>
  readonly read: (state: State) => Value
  readonly onChange: ((value: Value) => void) | undefined
  readonly interaction?: InteractionStateInput
}
export interface DOMCheckedControlOptions<State, Event, Command extends object, Value> {
  readonly element: HTMLElement; readonly role?: string; readonly attribute: 'aria-checked' | 'aria-pressed'
  readonly controlled: boolean; readonly initial: Result<State>; readonly toggleEvent: Event
  readonly reducer: (state: State, event: Event) => Result<MachineUpdate<State, Command>>
  readonly create: (value: Value) => Result<State>; readonly read: (state: State) => Value
  readonly format: (value: Value) => string; readonly onChange: ((value: Value) => void) | undefined; readonly onUpdate: (() => void) | undefined
  readonly interaction?: InteractionStateInput
  readonly supportsReadOnly?: boolean
  readonly applyValue?: (element: HTMLElement, value: Value) => void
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

export function createCheckedControlController<State, Event, Command extends object, Value>(
  options: CheckedControlControllerOptions<State, Event, Command, Value>,
): Result<CheckedControlController<State, Event, Value>> {
  const runtime = createControlledComponentController<State, Event, Command, Value>({
    controlled: options.controlled,
    initial: options.initial,
    reducer: options.reducer,
    create: (value) => options.create(value),
    read: options.read,
    onChange: (value) => options.onChange?.(value),
    ...(options.interaction === undefined ? {} : { interaction: options.interaction }),
  })
  if (!runtime.ok) return runtime
  return { ok: true, value: checkedControlAdapter(runtime.value) }
}

export function getCheckedControlAttributes<Value>(options: {
  readonly role?: string
  readonly attribute: 'aria-checked' | 'aria-pressed'
  readonly value: Value
  readonly format: (value: Value) => string
  readonly disabled?: boolean
  readonly readOnly?: boolean
  readonly supportsReadOnly?: boolean
  readonly native?: boolean
  readonly nativeReadOnly?: boolean
  /** An `input[type=checkbox]` host exposes checked state and its checkbox role natively. */
  readonly nativeCheckbox?: boolean
}): CheckedControlAttributes {
  const disabled = options.disabled ?? false
  const readOnly = options.readOnly ?? false
  const exposesARIAReadOnly = options.supportsReadOnly === true && readOnly
  const formatted = options.format(options.value)
  const nativeCheckbox = options.nativeCheckbox === true
  return Object.freeze({
    // `switch` remains an allowed role override of a native checkbox.
    role: nativeCheckbox && options.role === 'checkbox' ? undefined : options.role,
    ...(options.attribute === 'aria-checked'
      ? nativeCheckbox ? {} : { 'aria-checked': formatted }
      : { 'aria-pressed': formatted }),
    'aria-disabled': disabled ? 'true' : undefined,
    'aria-readonly': exposesARIAReadOnly ? 'true' : undefined,
    'data-state': checkedDataState(formatted),
    'data-disabled': disabled ? '' : undefined,
    'data-readonly': readOnly ? '' : undefined,
    disabled: options.native === true ? disabled : undefined,
    readOnly: options.nativeReadOnly === true && options.supportsReadOnly === true
      ? readOnly
      : undefined,
  })
}

export function createDOMCheckedControl<State, Event, Command extends object, Value>(options: DOMCheckedControlOptions<State, Event, Command, Value>): Result<DOMCheckedControl<State, Event, Value>> {
  const controller = createCheckedControlController<State, Event, Command, Value>({
    controlled: options.controlled,
    initial: options.initial,
    reducer: options.reducer,
    create: options.create,
    read: options.read,
    onChange: options.onChange,
    ...(options.interaction === undefined ? {} : { interaction: options.interaction }),
  })
  if (!controller.ok) return controller
  return { ok: true, value: new DOMCheckedControlImpl(options, controller.value) }
}
class DOMCheckedControlImpl<State, Event, Command extends object, Value> implements DOMCheckedControl<State, Event, Value> {
  readonly #options: DOMCheckedControlOptions<State, Event, Command, Value>
  readonly #controller: CheckedControlController<State, Event, Value>; readonly #click: () => void
  readonly #nativeCheckbox: boolean
  readonly #view: ControllerView
  /** True while the change that the browser has already made to a native checkbox is told. */
  #switched = false
  public constructor(options: DOMCheckedControlOptions<State, Event, Command, Value>, controller: CheckedControlController<State, Event, Value>) {
    this.#options = options; this.#controller = controller
    this.#click = (): void => {
      this.#switched = this.#nativeCheckbox
      try { this.handleEvent(options.toggleEvent) } finally { this.#switched = false }
    }
    const element = options.element as HTMLElement & { readonly type?: unknown }
    this.#nativeCheckbox = element.localName === 'input' && element.namespaceURI === 'http://www.w3.org/1999/xhtml' && element.type === 'checkbox'
    this.#view = new ControllerView(controller, () => { this.#project(!this.#switched) }, options.onUpdate)
    options.element.addEventListener('click', this.#click); this.updateAttributes()
  }
  public getSnapshot(): RevisionSnapshot<State> { return this.#controller.getSnapshot() }
  public syncControlledValue(value: Value): Result<RevisionSnapshot<State>> {
    return this.#view.run(() => this.#controller.syncControlledValue(value))
  }
  public handleEvent(event: Event): boolean {
    return this.#view.run(() => {
      let accepted = false
      attemptAll((attempt) => {
        attempt(() => { accepted = this.#controller.handleEvent(event) })
        // The browser has switched a native checkbox before the click, also one whose change is refused.
        attempt(() => { this.updateAttributes() })
      })
      return accepted
    })
  }
  public updateAttributes(): void { this.#project(true) }
  /** The application reads from a native checkbox what the browser made of it, until the change is told. */
  #project(native: boolean): void {
    const value = this.#options.read(this.#controller.getSnapshot().state)
    applyCheckedControlAttributes(this.#options.element, getCheckedControlAttributes({
      attribute: this.#options.attribute,
      value,
      format: this.#options.format,
      native: true,
      nativeReadOnly: true,
      nativeCheckbox: this.#nativeCheckbox,
      ...(this.#options.role === undefined ? {} : { role: this.#options.role }),
      ...(this.#options.interaction?.disabled === undefined ? {} : { disabled: this.#options.interaction.disabled }),
      ...(this.#options.interaction?.readOnly === undefined ? {} : { readOnly: this.#options.interaction.readOnly }),
      ...(this.#options.supportsReadOnly === undefined ? {} : { supportsReadOnly: this.#options.supportsReadOnly }),
    }))
    if (native && this.#nativeCheckbox && this.#options.attribute === 'aria-checked') {
      // Native checked state replaces aria-checked, so it always mirrors the canonical value.
      const formatted = this.#options.format(value), input = this.#options.element as HTMLInputElement
      input.checked = formatted === 'true'
      input.indeterminate = formatted === 'mixed'
    }
    this.#options.applyValue?.(this.#options.element, value)
  }
  public disconnect(): void {
    this.#view.disconnect()
    this.#options.element.removeEventListener('click', this.#click)
  }
}

function checkedControlAdapter<State, Event, Command, Value>(
  controller: ControlledComponentController<State, Event, Command, Value>,
): CheckedControlController<State, Event, Value> {
  return Object.freeze({
    getSnapshot: () => controller.getSnapshot(),
    follow: (listener: () => void) => controller.follow(listener),
    syncControlledValue: (value: Value) => controller.syncControlledValue(value),
    handleEvent: (event: Event) => controller.handle(event).ok,
  })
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

function checkedDataState(value: string): string {
  if (value === 'mixed') return 'indeterminate'
  return value === 'true' ? 'checked' : 'unchecked'
}
