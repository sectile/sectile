/**
 * What an event on a menu's trigger asks for. The connection reads it for its own listeners, and a renderer that mounts
 * the menu only once it opens reads it before there is a connection.
 */
import type { PositionRect } from '../../position.js'
import type { PopupInputMethod } from '../open-change.js'
import { isTriggerDisabled } from '../../interaction/interaction.attributes.js'

export interface MenuOpenIntent {
  readonly inputMethod: Exclude<PopupInputMethod, 'programmatic'>
  /** Where focus goes once the menu shows. A pointer opens a menu button without moving focus into the menu. */
  readonly focus: 'first' | 'last' | 'trigger'
  /** Where a context menu opens, in viewport CSS pixels; absent for the keyboard, which opens it at its trigger. */
  readonly anchorRect?: PositionRect
}

/** Null when the event does not open this kind of menu. It neither consumes the event nor changes state. */
export function readMenuOpenIntent(event: Event, kind: 'menu-button' | 'context-menu'): MenuOpenIntent | null {
  // The trigger of a context menu keeps its own purpose, and so its own state.
  if (event.defaultPrevented || (kind === 'menu-button' && isTriggerDisabled(event.currentTarget))) return null
  if (event.type === 'keydown') {
    const { key, shiftKey, altKey, ctrlKey, metaKey } = event as KeyboardEvent
    if (altKey || ctrlKey || metaKey) return null
    if (kind === 'context-menu') return key === 'ContextMenu' || (shiftKey && key === 'F10') ? { inputMethod: 'keyboard', focus: 'first' } : null
    return key === 'ArrowDown' ? { inputMethod: 'keyboard', focus: 'first' }
      : key === 'ArrowUp' ? { inputMethod: 'keyboard', focus: 'last' } : null
  }
  if (event.type !== (kind === 'context-menu' ? 'contextmenu' : 'click')) return null
  const { button, clientX, clientY, detail } = event as MouseEvent
  // Keyboard activation reports a click without a pointer detail, and a keyboard context menu without coordinates.
  if (kind === 'menu-button') return detail > 0 ? { inputMethod: 'pointer', focus: 'trigger' } : { inputMethod: 'keyboard', focus: 'first' }
  return button === 0 && clientX === 0 && clientY === 0 ? { inputMethod: 'keyboard', focus: 'first' }
    : { inputMethod: 'pointer', focus: 'first', anchorRect: { x: clientX, y: clientY, width: 0, height: 0 } }
}
