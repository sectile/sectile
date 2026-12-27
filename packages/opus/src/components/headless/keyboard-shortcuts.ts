import { computed, toValue, watchEffect, type MaybeRefOrGetter } from 'vue'
import { isCompositionKey } from '../../utils/composition-key'

export interface ShortcutOptions {
  handler(event: KeyboardEvent): void
  enabled?: MaybeRefOrGetter<boolean>
  /** By default, focused inputs and editable content keep their usual keys. */
  allowInEditable?: boolean
  /** A matched shortcut prevents the browser default unless this is false. */
  preventDefault?: boolean
  /** By default, holding the key does not repeat the action. */
  repeat?: boolean
}

export type Shortcuts = Readonly<Record<string, ShortcutOptions | ShortcutOptions['handler'] | false | null | undefined>>

type ShortcutTarget = HTMLElement | Document | Window
type PrimaryModifier = 'ctrl' | 'meta'

export interface ShortcutsOptions {
  /** Listen on the document by default. A target ref limits shortcuts to its element and descendants. */
  target?: MaybeRefOrGetter<ShortcutTarget | null | undefined>
  /** Override Primary, which defaults to Meta on Apple platforms and Ctrl elsewhere. */
  primaryModifier?: MaybeRefOrGetter<PrimaryModifier | undefined>
  /** When false, pause all shortcuts in this registration without canceling the key event. */
  enabled?: MaybeRefOrGetter<boolean>
}

const handledKeydowns = new WeakSet<Event>()
const modifierNames = new Set(['alt', 'ctrl', 'meta', 'mod', 'primary', 'shift'])

/** The keys of a shortcut, or nothing when the text is not one. */
export function readShortcut(shortcut: string) {
  const parts = shortcut.toLowerCase().split('+').map(part => part.trim())
  const key = parts.pop() ?? ''
  const physical = key.startsWith('code:')
  const value = physical ? key.slice('code:'.length) : key
  const modifiers = new Set(parts.map(part => part === 'control' ? 'ctrl' : part))
  const mod = modifiers.has('mod')
  const primary = modifiers.has('primary')
  const ctrl = modifiers.has('ctrl')
  const meta = modifiers.has('meta')
  if (!value || /\s/.test(value) || physical && !/^[a-z][a-z0-9]*$/.test(value)
    || modifiers.size !== parts.length || [...modifiers].some(part => !modifierNames.has(part))
    || mod && primary || (mod || primary) && (ctrl || meta)) return undefined

  return {
    key: key === 'space' ? ' ' : key === 'plus' ? '+' : value,
    physical,
    alt: modifiers.has('alt'),
    ctrl,
    meta,
    shift: modifiers.has('shift'),
    mod,
    primary,
  }
}

function parseShortcut(shortcut: string) {
  const keys = readShortcut(shortcut)
  if (!keys) throw new TypeError(`Invalid keyboard shortcut: ${shortcut}`)
  return keys
}

export function platformPrimaryModifier(target: ShortcutTarget): PrimaryModifier {
  const view = 'navigator' in target ? target : ('defaultView' in target ? target : target.ownerDocument).defaultView
  return /^(Mac|iPad|iPhone|iPod)/.test(view?.navigator.platform ?? '') ? 'meta' : 'ctrl'
}

function isEditable(event: KeyboardEvent) {
  return event.composedPath().some(target => {
    if (!('matches' in target)) return false
    const element = target as HTMLElement
    return element.isContentEditable || element.matches('input, textarea, select, [role="textbox"], [role="searchbox"]')
  })
}

/**
 * Register case-insensitive shortcuts. `Mod+K` accepts Ctrl or Meta, and
 * `Primary+Code:KeyZ` uses the platform modifier and the physical key position.
 * An inner element handles a matching shortcut before the document listener.
 * The active Vue scope releases the listener. The return value stops it early.
 */
export function useShortcuts(shortcuts: MaybeRefOrGetter<Shortcuts>, { target, primaryModifier, enabled }: ShortcutsOptions = {}): () => void {
  if (typeof document === 'undefined') return () => {}

  const bindings = computed(() => Object.entries(toValue(shortcuts)).flatMap(([shortcut, options]) => {
    if (!options) return []
    const binding: ShortcutOptions = typeof options === 'function' ? { handler: options } : options
    return [{ ...parseShortcut(shortcut), binding }]
  }))

  function onKeydown(input: Event, element: ShortcutTarget) {
    if (!('getModifierState' in input) || input.defaultPrevented || handledKeydowns.has(input)) return
    const event = input as KeyboardEvent
    if (isCompositionKey(event) || event.getModifierState('AltGraph')) return
    if (toValue(enabled) === false) return

    const key = event.key.toLowerCase()
    const code = event.code?.toLowerCase()
    for (const shortcut of bindings.value) {
      if (shortcut.key !== (shortcut.physical ? code : key) || shortcut.alt !== event.altKey || shortcut.shift !== event.shiftKey) continue
      const primary = shortcut.primary ? toValue(primaryModifier) ?? platformPrimaryModifier(element) : undefined
      const modifiersMatch = shortcut.mod
        ? event.ctrlKey !== event.metaKey
        : (shortcut.ctrl || primary === 'ctrl') === event.ctrlKey && (shortcut.meta || primary === 'meta') === event.metaKey
      if (!modifiersMatch) continue

      const { binding } = shortcut
      if (toValue(binding.enabled) === false || !binding.allowInEditable && isEditable(event)) continue

      handledKeydowns.add(event)
      if (binding.preventDefault !== false) event.preventDefault()
      if (!event.repeat || binding.repeat) binding.handler(event)
      return
    }
  }

  return watchEffect(onCleanup => {
    const element = target === undefined ? document : toValue(target)
    if (!element) return
    const listener = (event: Event) => onKeydown(event, element)
    element.addEventListener('keydown', listener)
    onCleanup(() => element.removeEventListener('keydown', listener))
  }, { flush: 'post' })
}
