/**
 * The focus side of hiding an overlay: visible focus inside keeps it shown, and focus left there by a pointer moves
 * to the trigger before the overlay hides and returns when it shows.
 */
import { focusElement, focusIsVisible } from '../focus.js'

export interface AnchorFocusContext {
  /** The surface and the surfaces of the layers opened from it. */
  readonly surfaces: () => readonly HTMLElement[]
  readonly fallback: () => HTMLElement | undefined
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
    const document = surfaces()[0]?.ownerDocument
    let active = document?.activeElement as HTMLElement | null | undefined
    while (active?.shadowRoot?.activeElement) active = active.shadowRoot.activeElement as HTMLElement
    return active != null && surfaces().some((surface) => surface.contains(active)) ? active : undefined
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
      let to = from.ownerDocument.activeElement
      // Nothing accepted the focus; it must still leave a surface that turns inert.
      if (to === from) {
        from.blur?.()
        to = from.ownerDocument.activeElement
      }
      held = { from, to }
    },
    restore() {
      const kept = held
      held = undefined
      // Focus the user or the application moved on since stays where it is.
      if (kept !== undefined && kept.from.isConnected && kept.from.ownerDocument.activeElement === kept.to) focusElement(kept.from)
    },
  }
}
