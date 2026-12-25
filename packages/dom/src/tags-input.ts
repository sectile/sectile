import type { Result } from '@sectile/core'
import { createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import { unwrap } from '@sectile/core/result'
import type { RevisionSnapshot } from '@sectile/core/revision'
import {
  createTagsInputController as createCoreTagsInputController,
  type TagsInputCommand,
  type TagsInputConfiguration as CoreTagsInputConfiguration,
  type TagsInputControlledValues,
  type TagsInputController as CoreTagsInputController,
  type TagsInputControllerOptions as CoreTagsInputControllerOptions,
  type TagsInputEvent,
  type TagsInputState,
} from '@sectile/core/tags-input'
import { projectAccessibleLabel, writeAttributes } from './interaction/interaction.attributes.js'
import { horizontalArrow, takesKey, unsupportedKey, usesKey, type KeyboardInput, type ReadingDirection } from './interaction/keyboard.js'
import { ConnectionListeners } from './internal/connection-listeners.js'
import { focusIsNowhere, watchFocusLoss, watchFocusTurn } from './internal/focus-loss.js'
import { withPageConfiguration, type PageConfiguration, type PageConfigured } from './internal/page-configuration.js'
import { writeFieldText } from './text/controlled-input.js'

export type { TagsInputChange, TagsInputControlledValues, TagsInputEvent, TagsInputPolicies, TagsInputState } from '@sectile/core/tags-input'

/** Return undefined to use the owner's default removal name. */
export type TagsInputRemoveLabelResolver = (value: string, index: number) => string | undefined
export function getTagsInputRemoveLabel(value: string, index: number, resolve?: TagsInputRemoveLabelResolver): string {
  return resolve?.(value, index) ?? `Remove ${value}`
}

/** What an application can change while the tags input is in use. What it leaves out takes its default. */
export interface TagsInputConfiguration extends CoreTagsInputConfiguration {
  readonly direction?: ReadingDirection
  readonly label?: string
  readonly removeLabel?: TagsInputRemoveLabelResolver
  /** Splits pasted text that contains a comma or line break into tags, with the draft around the caret. */
  readonly splitPaste?: boolean
}

export interface TagsInputControllerOptions
  extends TagsInputConfiguration, Omit<CoreTagsInputControllerOptions, keyof CoreTagsInputConfiguration> {}

export interface TagsInputKeyboardInput extends KeyboardInput {
  readonly shiftKey?: boolean
  /** Where the caret is for a key pressed in the text. Left out for a key pressed on a tag. */
  readonly caret?: 'start' | 'inside'
}

export interface TagsInputController
  extends Omit<CoreTagsInputController<TagsInputKeyboardInput, TagsInputCommand>, 'configure'>,
  PageConfigured<TagsInputConfiguration, TagsInputControlledValues, RevisionSnapshot<TagsInputState>> {}

export interface TagsInputConnectionOptions {
  readonly controller: TagsInputController
  readonly root: HTMLElement
  readonly input: HTMLInputElement
  readonly onUpdate?: () => void
}

export type TagsInputOptions = TagsInputControllerOptions & Omit<TagsInputConnectionOptions, 'controller'>

export type TagsInputValueChangeHandler = NonNullable<TagsInputOptions['onValueChange']>
export type TagsInputInputValueChangeHandler = NonNullable<TagsInputOptions['onInputValueChange']>
export type TagsInputAnnounceHandler = NonNullable<TagsInputOptions['onAnnounce']>
export type TagsInputUpdateHandler = NonNullable<TagsInputOptions['onUpdate']>

export interface TagsInputConnection {
  getSnapshot(): RevisionSnapshot<TagsInputState>
  syncControlledValues(values: TagsInputControlledValues): Result<RevisionSnapshot<TagsInputState>>
  /** Puts other rules and names in the place of the old ones. The text that is being typed stays. */
  configure(configuration: TagsInputConfiguration, values?: TagsInputControlledValues): Result<RevisionSnapshot<TagsInputState>>
  /** Gives the tags input the element that removes the tag at `index`. */
  setTagAttributes(element: HTMLElement, index: number): void
  /** Lets go of a tag whose element leaves the page. */
  releaseTag(element: HTMLElement): void
  handleEvent(event: TagsInputEvent): boolean
  /** Moves the focus to the current tag, or into the text. */
  focusCurrent(options?: FocusOptions): void
  /** Shows the state again after something else wrote to the text, such as the reset of a form. */
  refresh(): void
  disconnect(): void
}

export interface TagsInputRootAttributesOptions { readonly label?: string; readonly direction?: ReadingDirection; readonly disabled?: boolean }
export interface TagsInputTagAttributesOptions { readonly index: number; readonly current: number | null }
type TagsInputAttributeRecord = Readonly<Record<string, string | number | undefined>>

/** Accessibility attributes the tags input connection projects on its root, for server rendering and hydration. */
export function getTagsInputRootAttributes(options: TagsInputRootAttributesOptions = {}): TagsInputAttributeRecord {
  return Object.freeze({
    role: 'group', dir: options.direction ?? 'ltr', ...(options.label === undefined ? {} : { 'aria-label': options.label }),
    'aria-disabled': options.disabled === true ? 'true' : undefined,
  })
}

/** Accessibility attributes the tags input connection projects on one tag removal control; only the current tag is a Tab stop. */
export function getTagsInputTagAttributes(options: TagsInputTagAttributesOptions): TagsInputAttributeRecord {
  return Object.freeze({ role: 'button', tabindex: options.current === options.index ? 0 : -1 })
}

export function createTagsInputController(options: TagsInputControllerOptions): Result<TagsInputController> {
  const page: PageConfiguration<TagsInputConfiguration> = { current: options }
  const created = createCoreTagsInputController<TagsInputKeyboardInput, TagsInputCommand>(options, {
    toEvent: (input, state) => toTagsInputEvent(input, state, page.current.direction),
    toEffect: (command) => command,
    unsupported: unsupportedKey,
  })
  return created.ok ? { ok: true, value: withPageConfiguration(created.value, page) } : created
}

/** Connects a tags input to its elements. */
export function connectTagsInput(options: TagsInputConnectionOptions): TagsInputConnection {
  return new DOMTagsInput(options)
}

export function createTagsInput(options: TagsInputOptions): FacadeConnection<TagsInputConnection> {
  return unwrap(tryCreateTagsInput(options))
}

export function tryCreateTagsInput(options: TagsInputOptions): Result<FacadeConnection<TagsInputConnection>> {
  return createFacadeConnection(options, (connected: TagsInputOptions): Result<TagsInputConnection> => {
    const controller = createTagsInputController(connected)
    return controller.ok ? { ok: true, value: connectTagsInput({ ...connected, controller: controller.value }) } : controller
  })
}

function toTagsInputEvent(
  { key, caret, altKey, ctrlKey, metaKey, shiftKey }: TagsInputKeyboardInput,
  { tags, draft }: TagsInputState,
  direction: ReadingDirection | undefined,
): TagsInputEvent | null {
  if (altKey === true || ctrlKey === true || metaKey === true) return null
  const arrow = shiftKey === true ? null : horizontalArrow(key, direction)
  if (caret === undefined) return key === 'Backspace' || key === 'Delete' ? 'remove-current' : arrow
  if (key === 'Enter') return { type: 'add' }
  // Everything else is for the text, unless the caret stands where only the tags are left.
  if (caret !== 'start' || tags.length === 0) return null
  if (key === 'Backspace') return draft === '' ? 'remove-last' : null
  return arrow === 'previous' ? arrow : null
}

const LABELS: WeakMap<HTMLElement, string> = /* @__PURE__ */ new WeakMap()
const SEPARATORS = /[,\r\n]+/u
/** Text that comes from elsewhere. A comma in it is no key that a person has pressed. */
const TRANSFERRED = /^insertFrom(?!Composition)/u

class DOMTagsInput implements TagsInputConnection {
  readonly #controller: TagsInputController
  readonly #root: HTMLElement
  readonly #input: HTMLInputElement
  readonly #onUpdate: (() => void) | undefined
  readonly #listeners = new ConnectionListeners()
  readonly #tags = new Map<HTMLElement, number>()
  readonly #stopWatching: () => void
  #active = true
  #composing = false
  /** Whether Enter was pressed for the text that an input method was still composing. */
  #addsComposed = false
  /** The text that the field and the state last agreed on. Another one in the field has yet to be heard. */
  #heard: string
  /** Whether the owner has yet to answer to the text that was typed. */
  #answering = false

  public constructor({ controller, root, input, onUpdate }: TagsInputConnectionOptions) {
    this.#controller = controller
    this.#root = root
    this.#input = input
    this.#onUpdate = onUpdate
    this.#heard = input.value
    const listeners = this.#listeners
    listeners.add(input, 'focus', () => { if (this.getSnapshot().state.current !== null) this.handleEvent('focus-input') })
    listeners.add(input, 'input', (event) => {
      if (!this.#composing && !(event as InputEvent).isComposing) this.#read((event as InputEvent).inputType)
    })
    listeners.add(input, 'paste', this.#paste)
    listeners.add(input, 'compositionstart', () => {
      this.#composing = true
      this.#addsComposed = false
    })
    listeners.add(input, 'compositionend', this.#endComposition)
    listeners.add(root, 'keydown', this.#keydown)
    // A tag that is taken away while it has the focus leaves it to the one that takes its place.
    this.#stopWatching = watchFocusLoss<HTMLElement | null>(root, {
      place: (element) => this.#tagOf(element),
      lost: (tag, removed) => {
        if (tag !== null && (removed || !this.#tags.has(tag)) && focusIsNowhere(root.ownerDocument)) this.focusCurrent()
      },
    })
    this.#project()
  }

  public getSnapshot(): RevisionSnapshot<TagsInputState> { return this.#controller.getSnapshot() }

  public syncControlledValues(values: TagsInputControlledValues): Result<RevisionSnapshot<TagsInputState>> {
    return this.#publish(() => this.#controller.syncControlledValues(values))
  }

  public configure(
    configuration: TagsInputConfiguration, values?: TagsInputControlledValues,
  ): Result<RevisionSnapshot<TagsInputState>> {
    return this.#publish(() => this.#controller.configure(configuration, values))
  }

  public setTagAttributes(element: HTMLElement, index: number): void {
    if (!this.#active) return
    if (!this.#tags.has(element)) {
      this.#listeners.add(element, 'click', (event) => { if (!event.defaultPrevented) this.#remove(element) })
      this.#listeners.add(element, 'focus', () => { this.#enter(element) })
    }
    this.#tags.set(element, index)
    this.#projectTag(element, index)
  }

  public releaseTag(element: HTMLElement): void {
    if (!this.#tags.delete(element)) return
    this.#listeners.remove(element)
    projectAccessibleLabel(element, LABELS, () => undefined)
  }

  public handleEvent(event: TagsInputEvent): boolean {
    return this.#active && this.#act(() => this.#controller.handleEvent(event)).ok
  }

  public focusCurrent(options?: FocusOptions): void {
    if (!this.#active) return
    const { current } = this.getSnapshot().state
    const target = current === null ? this.#input : this.#elementAt(current)
    target?.focus(options)
  }

  public refresh(): void {
    if (!this.#active) return
    this.#heard = this.#input.value
    this.#project()
  }

  public disconnect(): void {
    if (!this.#active) return
    this.#active = false
    this.#listeners.remove()
    this.#stopWatching()
    for (const element of this.#tags.keys()) projectAccessibleLabel(element, LABELS, () => undefined)
    projectAccessibleLabel(this.#root, LABELS, () => undefined)
    this.#tags.clear()
  }

  readonly #keydown = (event: KeyboardEvent): void => {
    const input = this.#input, target = event.target as Element | null
    if (target === input && event.key === 'Enter' && (this.#composing || event.isComposing)) this.#addsComposed = true
    if (this.#composing || !takesKey(event) || (target !== input && this.#tagOf(target) === null)) return
    const { key, altKey, ctrlKey, metaKey, shiftKey } = event
    const pressed: TagsInputKeyboardInput = {
      key, altKey, ctrlKey, metaKey, shiftKey, ...(target === input ? { caret: isCaretAtStart(input) ? 'start' : 'inside' } : {}),
    }
    if (usesKey(this.#act(() => this.#controller.handleKeyboardInput(pressed)))) event.preventDefault()
  }

  readonly #paste = (event: ClipboardEvent): void => {
    if (!this.#controller.configuration.splitPaste || this.#composing) return
    const text = event.clipboardData?.getData('text/plain')
    if (!text || !SEPARATORS.test(text)) return
    const { value, selectionStart, selectionEnd } = this.#input
    const values = (value.slice(0, selectionStart ?? value.length) + text + value.slice(selectionEnd ?? value.length))
      .split(SEPARATORS).filter((part) => part.trim())
    if (values.length > 0 && this.handleEvent({ type: 'add-all', values })) event.preventDefault()
  }

  readonly #endComposition = (): void => {
    if (!this.#composing) return
    this.#composing = false
    const adds = this.#addsComposed
    this.#addsComposed = false
    if (!adds || !this.#hear({ type: 'add', value: this.#input.value })) this.#read()
  }

  /** Takes the text that a person has just changed. */
  #read(inputType?: string): void {
    const { value } = this.#input
    // Some browsers tell of the end of a composition twice.
    if (value === this.#heard && value === this.getSnapshot().state.draft) return
    this.#hear({ type: inputType !== undefined && TRANSFERRED.test(inputType) ? 'input' : 'type', value })
  }

  /** Hands the text of the field to its owner. It stays as it is until the owner has rendered an answer to it. */
  #hear(event: TagsInputEvent): boolean {
    this.#heard = this.#input.value
    this.#answering = true
    try { return this.handleEvent(event) }
    finally {
      // An owner renders in a microtask that was asked for before this one.
      queueMicrotask(() => {
        this.#answering = false
        if (this.#active) this.#projectText()
      })
    }
  }

  #remove(element: HTMLElement): void {
    const index = this.#tags.get(element)
    if (index !== undefined) this.handleEvent({ type: 'remove', index })
  }

  #enter(element: HTMLElement): void {
    const index = this.#tags.get(element)
    if (index !== undefined && index !== this.getSnapshot().state.current) this.handleEvent({ type: 'focus-tag', index })
  }

  /** Follows an event with the focus, which the application may have given to something else meanwhile. */
  #act<Outcome extends ReturnType<TagsInputController['handleEvent']>>(step: () => Outcome): Outcome {
    const mayFocus = watchFocusTurn(this.#root)
    const result = this.#publish(step)
    if (result.ok && result.commands.some(({ type }) => type !== 'announce-tags')) {
      // The tags are there once their owner has rendered them.
      queueMicrotask(() => { if (mayFocus()) this.focusCurrent() })
    }
    return result
  }

  /** Shows what a step changed, also when a callback of the application failed in it. */
  #publish<Outcome>(step: () => Outcome): Outcome {
    const before = this.getSnapshot()
    try { return step() }
    finally {
      if (this.#active && this.getSnapshot() !== before) {
        this.#project()
        this.#onUpdate?.()
      }
    }
  }

  #project(): void {
    const { direction, label } = this.#controller.configuration, { disabled, readOnly } = this.#controller.getInteraction()
    writeAttributes(this.#root, getTagsInputRootAttributes({ disabled, ...(direction === undefined ? {} : { direction }) }))
    projectAccessibleLabel(this.#root, LABELS, () => label)
    this.#input.disabled = disabled
    this.#input.readOnly = readOnly
    this.#projectText()
    for (const [element, index] of this.#tags) this.#projectTag(element, index)
  }

  #projectText(): void {
    const { draft } = this.getSnapshot().state, input = this.#input
    if (this.#composing || this.#answering) return
    if (input.value !== this.#heard && draft === this.#heard) return
    writeFieldText(input, draft)
    this.#heard = draft
  }

  #projectTag(element: HTMLElement, index: number): void {
    const { tags, current } = this.getSnapshot().state, value = tags[index]
    if (value === undefined) return
    const attributes = getTagsInputTagAttributes({ index, current })
    writeAttributes(element, attributes)
    element.tabIndex = attributes['tabindex'] as number
    element.dataset['tagsInputIndex'] = String(index)
    projectAccessibleLabel(element, LABELS, () => getTagsInputRemoveLabel(value, index, this.#controller.configuration.removeLabel))
  }

  #tagOf(target: Element | null): HTMLElement | null {
    if (target === null) return null
    for (const element of this.#tags.keys()) if (element === target || element.contains(target)) return element
    return null
  }

  /** The element of a tag. One that was given later stands for the tag now. */
  #elementAt(index: number): HTMLElement | undefined {
    let found: HTMLElement | undefined
    for (const [element, place] of this.#tags) if (place === index && element.isConnected !== false) found = element
    return found
  }
}

function isCaretAtStart({ value, selectionStart, selectionEnd }: HTMLInputElement): boolean {
  return selectionStart === null ? value === '' : selectionStart === 0 && selectionEnd === 0
}
