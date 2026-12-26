import type { InteractionStateInput } from '@sectile/core/interaction'

export interface DisclosureAccessibilityOptions {
  /** Whether the disclosure renders as a native button; any other element is a silent marker. */
  readonly button: boolean
  readonly expanded: boolean
  readonly disabled?: boolean
}
export interface DisclosureAccessibilityAttributes {
  readonly 'aria-expanded': 'true' | 'false' | undefined
  readonly 'aria-disabled': 'true' | undefined
  readonly 'aria-hidden': 'true' | undefined
}

/** Native buttons expose disclosure state; non-button markers stay hidden from assistive technology. */
export function getDisclosureAccessibilityAttributes(options: DisclosureAccessibilityOptions): DisclosureAccessibilityAttributes {
  if (!options.button) return { 'aria-expanded': undefined, 'aria-disabled': undefined, 'aria-hidden': 'true' }
  return {
    'aria-expanded': options.expanded ? 'true' : 'false',
    'aria-disabled': options.disabled === true ? 'true' : undefined,
    'aria-hidden': undefined,
  }
}

export interface DOMAttributeBinding {
  apply(values: Readonly<Record<string, string | number | undefined>>): void
  disconnect(): void
}

/** Writes what differs. The tab stop is left out, because whoever moves the focus owns it. */
export function writeAttributes(element: Element, attributes: Readonly<Record<string, string | number | undefined>>): void {
  for (const [name, value] of Object.entries(attributes)) {
    if (name === 'tabindex') continue
    const next = value === undefined ? null : String(value)
    if ((element.getAttribute?.(name) ?? null) === next) continue
    if (next === null) element.removeAttribute(name)
    else element.setAttribute(name, next)
  }
}

/** An element without the attribute says -1 as well, so the attribute is asked and not the property. */
export function writeTabIndex(element: HTMLElement, value: 0 | -1): void {
  if (element.getAttribute?.('tabindex') !== String(value)) element.tabIndex = value
}

/** Update generated names while leaving authored label sources in place. */
export function projectAccessibleLabel(
  element: HTMLElement,
  owned: WeakMap<HTMLElement, string>,
  resolve: () => string | undefined,
): void {
  projectFallback(element, 'aria-label', owned, () => element.getAttribute('aria-labelledby') === null ? resolve() : undefined)
}

/** Writes an attribute that the application left out. `owned` knows what was written here before, by the element. */
export function projectFallback(
  element: HTMLElement, name: string, owned: WeakMap<HTMLElement, string>, resolve: () => string | undefined,
): void {
  const current = element.getAttribute(name)
  const next = current === null || current === owned.get(element) ? resolve() : undefined
  if (next !== undefined) {
    if (current !== next) element.setAttribute(name, next)
    owned.set(element, next)
    return
  }
  if (current !== null && current === owned.get(element)) element.removeAttribute(name)
  owned.delete(element)
}

/** Internal bounded part projection; restore only values still owned by this binding. */
export function createDOMAttributeBinding(input: Element): DOMAttributeBinding {
  let element: Element | undefined = input
  const entries = new Map<string, { original: string | null; accepted: string | null }>()
  return {
    apply: values => {
      const target = element; if (!target) return
      for (const [name, value] of Object.entries(values)) {
        if (element !== target) return
        const accepted = value === undefined ? null : String(value), actual = target.getAttribute(name)
        if (element !== target) return
        let entry = entries.get(name)
        if (!entry) { entry = { original: actual, accepted }; entries.set(name, entry) }
        else entry.accepted = accepted
        if (actual === accepted) continue
        if (accepted === null) target.removeAttribute(name); else target.setAttribute(name, accepted)
      }
    },
    disconnect: () => {
      const target = element; if (!target) return
      element = undefined
      let failed = false, first: unknown
      try {
        for (const [name, entry] of entries) {
          try {
            if (entry.original === entry.accepted || target.getAttribute(name) !== entry.accepted) continue
            if (entry.original === null) target.removeAttribute(name); else target.setAttribute(name, entry.original)
          } catch (error) { if (!failed) { failed = true; first = error } }
        }
      } finally { entries.clear() }
      if (failed) throw first
    },
  }
}

/** Decorative markers stay silent; native disclosure buttons expose the owner's state. */
export function setDisclosureAccessibility(element: HTMLElement, expanded: boolean, disabled: boolean): void {
  const attributes = getDisclosureAccessibilityAttributes({ button: element.tagName === 'BUTTON', expanded, disabled })
  if (attributes['aria-hidden'] !== undefined) { element.setAttribute('aria-hidden', attributes['aria-hidden']); return }
  element.removeAttribute('aria-hidden')
  element.setAttribute('aria-expanded', attributes['aria-expanded']!)
  setInteractionAttributes(element, { disabled }, true)
}

interface AddedDisabled { owners: number; native: boolean; aria: string | null | undefined }
const addedDisabled = /* @__PURE__ */ new WeakMap<Element, AddedDisabled>()

/**
 * Lets an owner disable a control that the application wrote, such as the trigger of a popup. The control keeps a
 * disabled state of its own, and its owners take back only what they added. An owner releases it with `false`.
 */
export function createDisabledOwner(element: Element | undefined): (disabled: boolean) => void {
  let disables = false
  return (disabled) => {
    if (element === undefined || disabled === disables) return
    disables = disabled
    const added = addedDisabled.get(element) ?? { owners: 0, native: false, aria: undefined }
    added.owners += disabled ? 1 : -1
    if (disabled && added.owners === 1) {
      const aria = element.getAttribute('aria-disabled')
      if (aria !== 'true') { added.aria = aria; element.setAttribute('aria-disabled', 'true') }
      if ('disabled' in element && element.disabled !== true) { added.native = true; element.disabled = true }
      addedDisabled.set(element, added)
    } else if (added.owners === 0) {
      addedDisabled.delete(element)
      if (added.aria === null) element.removeAttribute('aria-disabled')
      else if (added.aria !== undefined) element.setAttribute('aria-disabled', added.aria)
      if (added.native) (element as Element as HTMLButtonElement).disabled = false
    }
  }
}

/** A trigger its author marked as unavailable does not act. A natively disabled one receives no input at all. */
export function isTriggerDisabled(trigger: EventTarget | null | undefined): boolean {
  return (trigger as Element | null | undefined)?.getAttribute?.('aria-disabled') === 'true'
}

export function setInteractionAttributes(
  element: HTMLElement,
  interaction: InteractionStateInput,
  native = false,
  projectReadOnly = false,
): void {
  const disabled = interaction.disabled ?? false
  if (disabled) element.setAttribute('aria-disabled', 'true')
  else (element as Partial<HTMLElement>).removeAttribute?.('aria-disabled')

  if (native && 'disabled' in element) {
    (element as HTMLButtonElement).disabled = disabled
  }

  if (projectReadOnly) {
    const readOnly = interaction.readOnly ?? false
    if (readOnly) element.setAttribute('aria-readonly', 'true')
    else (element as Partial<HTMLElement>).removeAttribute?.('aria-readonly')
    if ('readOnly' in element) (element as HTMLInputElement).readOnly = readOnly
  }
}