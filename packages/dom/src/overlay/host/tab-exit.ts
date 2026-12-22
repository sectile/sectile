/**
 * Moves on with Tab from a non-modal surface in the reading order of the page, where a portaled popup does not sit.
 */
import { focusElement } from '../focus.js'
import { reportLibraryFocusLeave } from './focus-leave.js'
import { firstFocusable, lastFocusable, nextFocusable } from './focusable.js'
import type { CreateOverlayTabExit, OverlayFocusContext } from './capability.contracts.js'

export const createTabExit: CreateOverlayTabExit = (context) => {
  const keydown = (event: KeyboardEvent): void => { moveOn(context, event) }
  return {
    bind: () => { context.surface.addEventListener('keydown', keydown) },
    unbind: () => { context.surface.removeEventListener('keydown', keydown) },
  }
}

function moveOn(context: OverlayFocusContext, event: KeyboardEvent): void {
  const { surface, trigger, layers, layerID } = context
  const { modal, trapFocus } = context.behavior()
  if (event.key !== 'Tab' || event.defaultPrevented || event.isComposing || modal || trapFocus || trigger === undefined) return
  const from = (event.composedPath?.()[0] ?? event.target) as HTMLElement
  const edge = event.shiftKey ? firstFocusable(surface) : lastFocusable(surface)
  // The surface itself holds focus only before its first control.
  if (from !== edge && !(from === surface && (event.shiftKey || edge === null))) return
  const owned = [surface, ...layers.getDescendantElements(layerID)]
  const to = event.shiftKey ? trigger : nextFocusable(trigger, owned)
  if (to === null) return
  focusElement(to)
  if (surface.ownerDocument.activeElement !== to && from.ownerDocument.activeElement === from) return
  event.preventDefault()
  reportLibraryFocusLeave(layers, layerID, { from, to, event })
}
