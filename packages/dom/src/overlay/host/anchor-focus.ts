/**
 * The focus side of hiding an overlay: visible focus inside keeps it shown, and focus left there by a pointer moves
 * to the trigger before the overlay hides and returns when it shows.
 */
import type { AnchorElement } from '../../internal/anchor-element.js'
import { holdsFocus, innermostFocusOf } from '../../internal/focus-loss.js'
import { focusElement, focusIsVisible } from '../focus.js'

export interface AnchorFocusContext {
  /** The surface and the surfaces of the layers opened from it. */
  readonly surfaces: () => readonly HTMLElement[]
  readonly fallback: () => AnchorElement | undefined
}

export interface AnchorFocus {
  /** Focus the user can see, or is typing into. */
  blocks(): boolean
  handOff(): void
  restore(): void
}

export type CreateAnchorFocus = (context: AnchorFocusContext) => AnchorFocus

export const createAnchorFocus: CreateAnchorFocus = ({ surfaces, fallback }) => {
  let held: { readonly from: HTMLElement; readonly to: Element | null } | undefined

  const focused = (): HTMLElement | undefined => {
    const surface = surfaces().find(holdsFocus)
    return surface === undefined ? undefined : innermostFocusOf(surface) as HTMLElement
  }

  return {
    blocks() {
      const element = focused()
      return element !== undefined && (element.tagName === 'IFRAME' || element.tagName === 'TEXTAREA'
        || element.tagName === 'INPUT' || element.isContentEditable === true || focusIsVisible(element))
    },
    handOff() {
      const from = focused()
      if (from === undefined) return
      focusElement(fallback())
      let to = innermostFocusOf(from)
      // Nothing accepted the focus; it must still leave a surface that turns inert.
      if (to === from) {
        from.blur?.()
        to = innermostFocusOf(from)
      }
      held = { from, to }
    },
    restore() {
      const kept = held
      held = undefined
      // Focus the user or the application moved on since stays where it is.
      if (kept !== undefined && kept.from.isConnected && innermostFocusOf(kept.from) === kept.to) focusElement(kept.from)
    },
  }
}
