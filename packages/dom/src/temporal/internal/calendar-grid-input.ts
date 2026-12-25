import type { InteractionIntent } from '@sectile/core/interaction'
import type { CalendarEvent } from '@sectile/temporal/calendar'

type CalendarKeyInput = Pick<KeyboardEvent, 'key' | 'altKey' | 'ctrlKey' | 'metaKey' | 'shiftKey'>
type CalendarKeyEvent = Extract<CalendarEvent, string>
type GridEvent = string | { readonly type: string }

/** The key a calendar grid acts on: horizontal arrows point at the neighbour that right-to-left writing mirrors. */
export function getCalendarGridKey(event: Pick<KeyboardEvent, 'key'>, grid: HTMLElement): string {
  const { key } = event
  if (key !== 'ArrowLeft' && key !== 'ArrowRight') return key
  if (grid.ownerDocument?.defaultView?.getComputedStyle?.(grid).direction !== 'rtl') return key
  return key === 'ArrowLeft' ? 'ArrowRight' : 'ArrowLeft'
}

// A native key event as a day grid reads it, or null when the key is not the grid's.
export function toCalendarGridEvent(input: CalendarKeyInput, key: string = input.key): CalendarKeyEvent | null {
  if (input.altKey || input.ctrlKey || input.metaKey) return null
  switch (key) {
    case 'ArrowLeft': return 'previous-day'
    case 'ArrowRight': return 'next-day'
    case 'ArrowUp': return 'previous-week'
    case 'ArrowDown': return 'next-week'
    case 'Home': return 'start-of-week'
    case 'End': return 'end-of-week'
    case 'PageUp': return input.shiftKey ? 'previous-year' : 'previous-month'
    case 'PageDown': return input.shiftKey ? 'next-year' : 'next-month'
    case 'Enter': case ' ': return 'select-highlighted'
    default: return null
  }
}

// Popup pickers add Escape, which closes them.
export function toPickerGridEvent(input: CalendarKeyInput, key: string = input.key): CalendarKeyEvent | 'close' | null {
  return key === 'Escape' && !input.altKey && !input.ctrlKey && !input.metaKey ? 'close' : toCalendarGridEvent(input, key)
}

// Whether a picker event changes the value. A read-only picker still opens, closes and browses, and a disabled one closes.
export function pickerInteractionIntent(event: GridEvent): InteractionIntent {
  const type = typeof event === 'string' ? event : event.type
  if (type === 'close') return 'configure'
  if (type === 'set-view-mode' || type === 'select-month') return 'navigate'
  return type === 'clear' || type === 'commit-range' || type.startsWith('select') || type.startsWith('set-') ? 'mutate' : 'navigate'
}

// Whether the event names the day it picks. That day was pressed, so it is in view and focus does not scroll to it.
export function picksShownDay(event: GridEvent): boolean {
  return typeof event !== 'string' && (event.type === 'select' || event.type === 'select-date')
}

// Whether focus is inside the grid, read from the document or shadow tree that holds it.
export function gridHasFocus(grid: HTMLElement): boolean {
  const root = (grid.getRootNode?.() ?? grid.ownerDocument) as Partial<DocumentOrShadowRoot> | undefined
  const focused = root?.activeElement
  return focused != null && grid.contains(focused)
}

// Whether an event brings focus to the highlighted cell. A pick does; navigation only carries focus that is already
// in the grid, so a month button or a value its owner sets keeps focus where the person left it.
export function movesGridFocus(event: GridEvent, details: { readonly highlightChanged: boolean; readonly gridFocused: boolean }): boolean {
  const type = typeof event === 'string' ? event : event.type
  if (type.startsWith('select')) return details.highlightChanged || details.gridFocused
  return details.highlightChanged && details.gridFocused && pickerInteractionIntent(event) === 'navigate'
}
