import { Window } from 'happy-dom'

/** A page whose elements lie where a test puts them, and a pointer that presses them. */
export function createTrackPage(t) {
  const window = new Window({ url: 'https://sectile.dev/track' }), { document } = window
  t.after(() => window.happyDOM.close())
  const listeners = new Set()

  /** Adds an element. Without a place of its own it covers 0 to 100 in both directions. */
  const add = (parent = document.body, { left = 0, top = 0, width = 100, height = 100 } = {}, tag = 'div') => {
    const element = document.createElement(tag), captured = new Set()
    element.place = { left, top, width, height }
    element.measured = 0
    element.captured = captured
    element.getBoundingClientRect = () => {
      const { left, top, width, height } = element.place
      element.measured += 1
      return { left, top, width, height, right: left + width, bottom: top + height }
    }
    element.setPointerCapture = (id) => { captured.add(id) }
    element.hasPointerCapture = (id) => captured.has(id)
    element.releasePointerCapture = (id) => { captured.delete(id) }
    const attach = element.addEventListener.bind(element), detach = element.removeEventListener.bind(element)
    element.addEventListener = (type, listener) => { listeners.add(listener); attach(type, listener) }
    element.removeEventListener = (type, listener) => { listeners.delete(listener); detach(type, listener) }
    parent.append(element)
    return element
  }
  const pointer = (type) => (target, clientX, clientY = 50, init = {}) => {
    const event = new window.PointerEvent(type, {
      bubbles: true, cancelable: true, button: 0, isPrimary: true, pointerId: 1, clientX, clientY, ...init,
    })
    target.dispatchEvent(event)
    return event.defaultPrevented
  }
  return {
    window, document, add,
    /** How many listeners are attached to the elements now. */
    attached: () => listeners.size,
    down: pointer('pointerdown'), move: pointer('pointermove'), up: pointer('pointerup'),
    cancel: pointer('pointercancel'), lose: pointer('lostpointercapture'),
    key: (target, key, init = {}) => {
      const event = new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init })
      target.dispatchEvent(event)
      return event.defaultPrevented
    },
  }
}
