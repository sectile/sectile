import { onMounted, shallowRef, type ShallowRef } from 'vue'
import { platformPrimaryModifier, readShortcut } from './keyboard-shortcuts'

const keyNames: Readonly<Record<string, string>> = {
  arrowup: '↑', arrowdown: '↓', arrowleft: '←', arrowright: '→', enter: '↵', escape: 'Esc', backspace: '⌫', delete: 'Del',
  space: 'Space', plus: '+', pageup: 'Page Up', pagedown: 'Page Down',
}
// Each platform writes the modifiers in its own order and with its own names.
const appleModifiers = [['ctrl', '⌃'], ['alt', '⌥'], ['shift', '⇧'], ['meta', '⌘']] as const
const otherModifiers = [['ctrl', 'Ctrl'], ['alt', 'Alt'], ['shift', 'Shift'], ['meta', 'Meta']] as const

function keyText(key: string): string {
  const name = key.replace(/^code:(?:key|digit)?/iu, '')
  return keyNames[name.toLowerCase()] ?? ([...name].length === 1 ? name.toUpperCase() : name)
}

/** One shortcut, or several in turn with a space between them, as the keyboard of the person names its keys. */
export function shortcutText(shortcut: string, apple: boolean): string {
  return shortcut.trim().replace(/\s*\+\s*/gu, '+').split(/\s+/u).map(step => {
    const keys = readShortcut(step)
    if (!keys) return step
    const primary = keys.mod || keys.primary
    const held = { ctrl: keys.ctrl || primary && !apple, alt: keys.alt, shift: keys.shift, meta: keys.meta || primary && apple }
    const names = (apple ? appleModifiers : otherModifiers).flatMap(([modifier, name]) => held[modifier] ? [name as string] : [])
    return [...names, keyText(step.slice(step.lastIndexOf('+') + 1))].join(apple ? '' : '+')
  }).join(' ')
}

/** Whether the keyboard has the keys of Apple. The server cannot tell, so this is known once the component is mounted. */
export function useApplePlatform(): Readonly<ShallowRef<boolean>> {
  const apple = shallowRef(false)
  onMounted(() => { apple.value = platformPrimaryModifier(document) === 'meta' })
  return apple
}
