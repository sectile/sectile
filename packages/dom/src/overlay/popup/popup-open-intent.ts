/**
 * Which events on a trigger open a popup, apart from any connection, so a component that has not connected its popup
 * yet decides as the connection does.
 */
import { isTriggerDisabled } from '../../interaction/interaction.attributes.js'
import type { PopupInputMethod } from '../open-change.js'

/** What an event on the trigger of a popup asks for while no connection listens. */
export interface PopupOpenIntent { readonly inputMethod: Exclude<PopupInputMethod, 'programmatic'> }

/** A touch never rests on an element, so it neither opens nor holds a popup. */
export function pointerRests(event: Event): boolean { return (event as PointerEvent).pointerType !== 'touch' }

/** Null when the event does not open the popup. It neither consumes the event nor changes state. */
export function readPopupOpenIntent(event: Event): PopupOpenIntent | null {
  if (event.defaultPrevented || event.type !== 'click' || isTriggerDisabled(event.currentTarget)) return null
  // Keyboard activation reports a click without a pointer detail.
  return { inputMethod: (event as MouseEvent).detail > 0 ? 'pointer' : 'keyboard' }
}
