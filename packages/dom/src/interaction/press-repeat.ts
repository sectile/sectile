/** Repeats the action of a button while a press holds it. */
import { releasePointer } from '../internal/connection-listeners.js'

/** How long a press holds the button before its action repeats, and how long a released touch may take to click. */
const holdDelay = 400
const repeatInterval = 50
const unavailable = ':disabled, [aria-disabled="true"]'

export interface PressRepeatOptions {
  readonly button: HTMLElement
  /** Runs the action once more. False when nothing is left to repeat, which ends the repetition. */
  readonly onRepeat: () => boolean
}

export interface PressRepeatConnection { disconnect(): void }

interface Press {
  readonly pointerId: number
  readonly view: Window
  /** The pointer is still down on the button, in a window that has the focus. */
  holding: boolean
  /** The action ran for this press, so the click that ends it has nothing left to do. */
  repeated: boolean
}

/**
 * Repeats an action while the primary pointer holds a button.
 *
 * The first run belongs to the click of the button, since a touch that turns into scrolling never clicks. The click that
 * ends a press which has repeated arrives with its default prevented, so a handler that respects that adds no run.
 */
export function createPressRepeat(options: PressRepeatOptions): PressRepeatConnection {
  return new PressRepeat(options)
}

class PressRepeat implements PressRepeatConnection {
  readonly #button: HTMLElement
  readonly #onRepeat: () => boolean
  #press: Press | undefined
  #timer: ReturnType<typeof setTimeout> | undefined

  readonly #down = (event: PointerEvent): void => {
    if (!event.isPrimary) return
    // The end of a press can be lost, for example to another window.
    this.#end()
    const view = this.#button.ownerDocument.defaultView
    // With Control, a press opens the context menu of a Mac.
    if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || view === null || this.#button.matches(unavailable)) return
    this.#press = { pointerId: event.pointerId, view, holding: true, repeated: false }
    // A captured touch would not report that it left the button.
    releasePointer(event.target as HTMLElement, event)
    view.addEventListener('pointerup', this.#up, true)
    view.addEventListener('pointercancel', this.#up, true)
    view.addEventListener('blur', this.#leave)
    this.#button.addEventListener('pointerleave', this.#leave)
    if (event.pointerType !== 'mouse') this.#button.addEventListener('contextmenu', this.#contextMenu)
    this.#timer = setTimeout(this.#repeat, holdDelay)
  }

  readonly #repeat = (): void => {
    const press = this.#press
    if (press === undefined) return
    this.#timer = undefined
    // A disabled button gets no click, and its release may not be reported.
    if (this.#button.matches(unavailable)) { this.#end(); return }
    if (!this.#onRepeat()) return
    press.repeated = true
    // The action can end the press, for example when it removes the button.
    if (this.#press === press && press.holding) this.#timer = setTimeout(this.#repeat, repeatInterval)
  }

  /** The press goes on without repeating: it can still come back and click. */
  readonly #leave = (): void => {
    if (this.#press !== undefined) this.#press.holding = false
    clearTimeout(this.#timer)
    this.#timer = undefined
  }

  readonly #up = (event: PointerEvent): void => {
    if (event.pointerId !== this.#press?.pointerId) return
    const clicks = event.type === 'pointerup' && this.#press.repeated
    if (!clicks) { this.#end(); return }
    this.#leave()
    // The click of a touch follows in a later task. One that comes much later is not of this press.
    this.#button.addEventListener('click', this.#click, true)
    this.#timer = setTimeout(this.#end, holdDelay)
  }

  readonly #click = (event: Event): void => {
    event.preventDefault()
    this.#end()
  }

  readonly #contextMenu = (event: Event): void => { event.preventDefault() }

  /** Removes everything that one press added. */
  readonly #end = (): void => {
    clearTimeout(this.#timer)
    this.#timer = undefined
    const press = this.#press
    if (press === undefined) return
    this.#press = undefined
    press.view.removeEventListener('pointerup', this.#up, true)
    press.view.removeEventListener('pointercancel', this.#up, true)
    press.view.removeEventListener('blur', this.#leave)
    this.#button.removeEventListener('pointerleave', this.#leave)
    this.#button.removeEventListener('contextmenu', this.#contextMenu)
    this.#button.removeEventListener('click', this.#click, true)
  }

  public constructor({ button, onRepeat }: PressRepeatOptions) {
    this.#button = button
    this.#onRepeat = onRepeat
    button.addEventListener('pointerdown', this.#down)
  }

  public disconnect(): void {
    this.#end()
    this.#button.removeEventListener('pointerdown', this.#down)
  }
}
