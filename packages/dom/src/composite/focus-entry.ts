import type { StableID } from '@sectile/core'
import { findDelegatedIdentity } from '../identity/delegated-event.js'
import { focusedElementOf } from '../internal/focus-loss.js'

/** Where Tab stops: at the root, at the current item, or at each item. */
export type CompositeFocusEntryMode = 'root' | 'item' | 'each'

export interface CompositeFocusEntryBindingOptions {
  readonly available?: boolean
  readonly fallbackEligible?: boolean
}

interface FocusBinding {
  readonly element: HTMLElement
  readonly available: boolean
  readonly fallbackEligible: boolean
  readonly rank: number | null
}

export class DOMCompositeFocusEntry<ID extends StableID> {
  readonly #mode: CompositeFocusEntryMode
  readonly #root: HTMLElement
  #rootEnabled: boolean
  readonly #rank: ((id: ID) => number | null) | undefined
  readonly #bindings = new Map<ID, FocusBinding>()
  readonly #owners = new WeakMap<HTMLElement, ID>()
  /** The tabindex each element had before, which it gets back. */
  readonly #originals = new WeakMap<HTMLElement, string | null>()
  #current: ID | null
  #edited = false
  #fallback: ID | null = null

  public constructor(options: {
    readonly mode: CompositeFocusEntryMode
    readonly root: HTMLElement
    readonly current: ID | null
    readonly rootEnabled?: boolean
    readonly rank?: (id: ID) => number | null
  }) {
    this.#mode = options.mode
    this.#root = options.root
    this.#current = options.current
    this.#rootEnabled = options.rootEnabled ?? true
    this.#rank = options.rank
    if (this.#mode === 'each') return
    this.#remember(this.#root)
    this.#root.tabIndex = this.#mode === 'root' && this.#rootEnabled ? 0 : -1
  }

  public bind(
    element: HTMLElement,
    id: ID,
    options: CompositeFocusEntryBindingOptions = {},
  ): void {
    const previousEntry = this.#entryElement()
    const previous = this.#bindings.get(id)
    const replaced = previous !== undefined && previous.element !== element ? previous.element : null
    this.#remember(element)
    if (previous !== undefined && replaced !== null) {
      if (this.#owners.get(previous.element) === id) this.#owners.delete(previous.element)
    }
    const previousOwner = this.#owners.get(element)
    if (previousOwner !== undefined && previousOwner !== id) {
      this.#dropBinding(previousOwner, element)
    }
    const available = options.available ?? true
    const fallbackEligible = options.fallbackEligible ?? available
    const rank = this.#mode === 'item' && fallbackEligible
      ? this.#rank?.(id) ?? null
      : null
    this.#bindings.set(id, { element, available, fallbackEligible, rank })
    this.#owners.set(element, id)
    this.#updateFallback(id)
    const nextEntry = this.#entryElement()
    // A host that writes the attributes of the item again may have written its tabindex as well.
    if (this.#mode === 'each') setTabIndex(element, available ? 0 : -1)
    else if (element !== previousEntry && element !== nextEntry) setTabIndex(element, -1)
    else if (previousEntry === nextEntry) setTabIndex(element, 0)
    this.#projectEntry(previousEntry, nextEntry)
    if (replaced !== null && !this.#owners.has(replaced)) this.#restore(replaced)
  }

  public release(id: ID, element?: HTMLElement): void {
    const binding = this.#bindings.get(id)
    if (binding === undefined || (element !== undefined && binding.element !== element)) return
    const previousEntry = this.#entryElement()
    this.#dropBinding(id, binding.element)
    this.#projectEntry(previousEntry)
    this.#restore(binding.element)
  }

  public setCurrent(current: ID | null): void {
    if (this.#current === current) return
    const previousEntry = this.#entryElement()
    this.#current = current
    this.#projectEntry(previousEntry)
  }

  /** Whether the focus is in an editor inside the current item. Going back with Tab then leaves the item too. */
  public setEdited(edited: boolean): void {
    if (this.#edited === edited) return
    const previousEntry = this.#entryElement()
    this.#edited = edited
    this.#projectEntry(previousEntry)
  }

  /** Whether the root is a tab stop while no item is one. */
  public setRootEnabled(enabled: boolean): void {
    if (this.#rootEnabled === enabled) return
    const previousEntry = this.#entryElement()
    this.#rootEnabled = enabled
    this.#projectEntry(previousEntry)
  }

  /** Whether the item can be a tab stop. Nothing is written for an item that stays as it is. */
  public setAvailable(id: ID, available: boolean): void {
    const binding = this.#bindings.get(id)
    if (binding !== undefined && binding.available !== available) this.bind(binding.element, id, { available })
  }

  /** Asks again for every item, as after other items or rules, and looks only once for the tab stop. */
  public update(read: (id: ID) => Required<CompositeFocusEntryBindingOptions>): void {
    const previousEntry = this.#entryElement()
    for (const [id, { element }] of this.#bindings) {
      const { available, fallbackEligible } = read(id)
      this.#bindings.set(id, { element, available, fallbackEligible, rank: fallbackEligible ? this.#rank?.(id) ?? null : null })
    }
    this.#repairFallback()
    this.#projectEntry(previousEntry)
  }

  public elementFor(id: ID): HTMLElement | undefined {
    return this.#bindings.get(id)?.element
  }

  /** The items that have an element, in the order in which they got it. */
  public ids(): readonly ID[] { return [...this.#bindings.keys()] }

  /** The item that holds the target of an event. An item of a composite inside it is not asked. */
  public ownerOf(target: EventTarget | null): ID | null {
    return findDelegatedIdentity(target, this.#root, this.#owners)
  }

  public disconnect(): void {
    for (const binding of this.#bindings.values()) this.#restore(binding.element)
    if (this.#mode !== 'each') this.#restore(this.#root)
    this.#bindings.clear()
    this.#current = null
    this.#fallback = null
  }

  #remember(element: HTMLElement): void {
    if (this.#originals.has(element) || typeof element.getAttribute !== 'function') return
    this.#originals.set(element, element.getAttribute('tabindex'))
  }

  /** Gives an element its own tabindex back, so a button that stays on the page can be reached again. */
  #restore(element: HTMLElement): void {
    const original = this.#originals.get(element)
    this.#originals.delete(element)
    // A browser takes the focus from an element whose tabindex is removed, and a new connection may follow at once.
    if (original === undefined || (original === null && focusedElementOf(element) === element)) element.tabIndex = -1
    else if (original === null) element.removeAttribute('tabindex')
    else element.setAttribute('tabindex', original)
  }

  #dropBinding(id: ID, element: HTMLElement): void {
    const binding = this.#bindings.get(id)
    if (binding === undefined || binding.element !== element) return
    this.#bindings.delete(id)
    if (this.#owners.get(element) === id) this.#owners.delete(element)
    if (this.#fallback === id) this.#repairFallback()
  }

  #updateFallback(id: ID): void {
    if (this.#mode !== 'item') return
    const binding = this.#bindings.get(id)
    if (binding === undefined) return
    if (!binding.available || !binding.fallbackEligible || binding.rank === null) {
      if (this.#fallback === id) this.#repairFallback()
      return
    }
    if (this.#fallback === id) return
    const currentFallback = this.#fallback === null ? undefined : this.#bindings.get(this.#fallback)
    if (
      currentFallback === undefined
      || !currentFallback.available
      || !currentFallback.fallbackEligible
      || currentFallback.rank === null
      || binding.rank < currentFallback.rank
    ) {
      this.#fallback = id
    }
  }

  #repairFallback(): void {
    this.#fallback = null
    let bestRank = Number.POSITIVE_INFINITY
    for (const [id, binding] of this.#bindings) {
      if (!binding.available || !binding.fallbackEligible || binding.rank === null) continue
      if (binding.rank >= bestRank) continue
      bestRank = binding.rank
      this.#fallback = id
    }
  }

  #entryElement(): HTMLElement | null {
    if (this.#mode === 'each') return null
    if (this.#current !== null) {
      const current = this.#bindings.get(this.#current)
      if (current?.available === true) return this.#edited ? null : current.element
    }
    if (this.#mode === 'root') return this.#rootEnabled ? this.#root : null
    if (this.#fallback === null) return null
    const fallback = this.#bindings.get(this.#fallback)
    return fallback?.available === true ? fallback.element : null
  }

  #projectEntry(
    previousEntry: HTMLElement | null,
    nextEntry: HTMLElement | null = this.#entryElement(),
  ): void {
    if (previousEntry === nextEntry) return
    if (previousEntry !== null) previousEntry.tabIndex = -1
    if (nextEntry !== null) nextEntry.tabIndex = 0
  }
}

/** An element without the attribute says -1 as well, so the attribute is asked and not the property. */
function setTabIndex(element: HTMLElement, value: 0 | -1): void {
  if (element.getAttribute?.('tabindex') !== String(value)) element.tabIndex = value
}
