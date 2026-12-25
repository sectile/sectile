import type { SectileError } from '@sectile/core'

export type ReadingDirection = 'ltr' | 'rtl'

export interface KeyboardInput {
  readonly key: string
  readonly altKey?: boolean
  readonly ctrlKey?: boolean
  readonly metaKey?: boolean
  readonly getModifierState?: (key: string) => boolean
}

const TYPED = 'textarea,select,[contenteditable]:not([contenteditable="false"]),[role="textbox"]'
const FIELDS = `input,${TYPED}`
/** An input that a person presses is a button by another name. Any other one uses the arrows and the letters itself. */
export const EDITED: string = `input${['button', 'checkbox', 'color', 'file', 'hidden', 'image', 'radio', 'reset', 'submit'].map((type) => `:not([type="${type}"])`).join('')},${TYPED}`
const PRESSED = 'button,a[href],summary'
const MULTILINE = 'textarea,[contenteditable]:not([contenteditable="false"])'
/** A disabled control has no keys. The others name nothing here, so the page or an outer control may use the key. */
const LEFT_KEYS: ReadonlySet<string> = /* @__PURE__ */ new Set(['interaction-disabled', 'unsupported-dom-key', 'typeahead-no-match'])

/** False for a key that an inner control used already, or that belongs to the input method. */
export function takesKey(event: Partial<Pick<KeyboardEvent, 'defaultPrevented' | 'isComposing'>>): boolean {
  return event.defaultPrevented !== true && event.isComposing !== true
}

/**
 * Whether a group of items takes a key that reached its `root`. `item` is the own item that holds the target.
 *
 * The innermost control that uses a key has it: a field inside an item, or an item that is a field, keeps every key, a
 * button or a link inside an item keeps Enter and Space, and a control beside the items keeps all of its keys.
 */
export function ownsKey(event: KeyboardEvent, root: Element, item: Element | null | undefined): boolean {
  if (!takesKey(event)) return false
  const target = event.target as Element | null | undefined
  if (target == null || target === root) return true
  if (target === item) return target.matches?.(EDITED) !== true
  if (item == null || target.matches?.(FIELDS)) return false
  return !((event.key === 'Enter' || event.key === ' ') && target.matches?.(PRESSED))
}

/**
 * Whether a key inside the editor of a cell ends the edit. Every other key belongs to the editor: Enter still presses
 * a button beside the field, and still breaks the line of a longer text together with Shift.
 */
export function endsEdit(event: KeyboardEvent): boolean {
  if (!takesKey(event)) return false
  const target = event.target as Element | null
  if (event.key !== 'Enter') return event.key === 'Escape'
  return target?.matches?.(PRESSED) !== true && !(event.shiftKey && target?.matches?.(MULTILINE) === true)
}

/**
 * Whether a control used a key, so the browser must not act on it as well. A key that means something to the control
 * is used also when nothing can move or change, or Space would scroll the page of a list that has no current item. For
 * the same reason a Space is used that was typed into a name and found nothing.
 */
export function usesKey(
  result: { readonly ok: true } | { readonly ok: false; readonly error: { readonly code: string } },
  input?: Pick<KeyboardInput, 'key'>,
): boolean {
  return result.ok || !LEFT_KEYS.has(result.error.code) || (result.error.code === 'typeahead-no-match' && input?.key === ' ')
}

/** Refuses a key that means nothing to the control `name`. */
export function unsupportedKey(input: KeyboardInput, name: string): SectileError {
  return {
    class: 'transition-rejection',
    code: 'unsupported-dom-key',
    message: `DOM keyboard input does not map to a ${name} semantic event.`,
    details: { key: input.key },
  }
}

/** The letter that a key types, or null for a key that types none and for a shortcut. */
export function printableKey(input: KeyboardInput): string | null {
  const { key } = input
  if (key.length !== 1 && (key.length !== 2 || key.codePointAt(0)! <= 0xffff)) return null
  // Windows reports the key for a third letter, such as the ł of a Polish keyboard, as Control and Alt together.
  const shortcut = input.altKey === true || input.ctrlKey === true || input.metaKey === true
  return shortcut && input.getModifierState?.('AltGraph') !== true ? null : key
}

export function horizontalArrow(
  key: string,
  direction: ReadingDirection = 'ltr',
): 'next' | 'previous' | null {
  if (key === 'ArrowRight') return direction === 'rtl' ? 'previous' : 'next'
  if (key === 'ArrowLeft') return direction === 'rtl' ? 'next' : 'previous'
  return null
}
