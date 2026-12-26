/**
 * Moves on with Tab from a non-modal surface in the reading order of the page, where a portaled popup does not sit.
 */
import { focusedElementOf } from '../../internal/focus-loss.js'
import { focusElement } from '../focus.js'
import { reportLibraryFocusLeave } from './focus-leave.js'
import { nextFocusable, tabbableBeyond } from './focusable.js'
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
  // Inside a shadow tree document order says nothing about the surface, so the browser decides.
  if (from.getRootNode() !== surface.getRootNode() || tabbableBeyond(surface, from, event.shiftKey)) return
  const owned = [surface, ...layers.getDescendantElements(layerID)]
  const to = event.shiftKey ? trigger : nextFocusable(trigger, owned)
  if (to === null) {
    // The browser takes it out of the page, or keeps it where it is when it has nowhere to go.
    reportLibraryFocusLeave(layers, layerID, { from, to, event })
    return
  }
  focusElement(to)
  if (focusedElementOf(to) !== to && focusedElementOf(from) === from) return
  event.preventDefault()
  reportLibraryFocusLeave(layers, layerID, { from, to, event })
}
