/** One pointer that a control has from its press to its release. */
import { releasePointer, retireDrag, takeDrag, type ConnectionListeners } from './connection-listeners.js'

export interface HeldPointerOptions<Part> {
  /** What a press takes hold of, or null for nothing. */
  readonly take: (event: PointerEvent) => Part | null
  /** Answers a press, once the pointer is captured. */
  readonly press: (part: Part) => void
  /** Follows the pointer, from the place of its press on. */
  readonly move: (part: Part, event: PointerEvent) => void
  /** Whether the control still has the part that the connection before this one held. */
  readonly accepts: (part: Part) => boolean
}

/** Owns one pointer from its press to its release, also over the connection that takes the place of this one. */
export class HeldPointer<Part> {
  readonly #target: HTMLElement
  readonly #options: HeldPointerOptions<Part>
  #held: { readonly pointerId: number; readonly part: Part } | null = null
  #active = true

  public constructor(listeners: ConnectionListeners, target: HTMLElement, options: HeldPointerOptions<Part>) {
    this.#target = target
    this.#options = options
    const release = (event: PointerEvent): void => { if (event.pointerId === this.#held?.pointerId) this.end() }
    listeners.add(target, 'pointerdown', this.#press)
    listeners.add(target, 'pointermove', this.#move)
    listeners.add(target, 'pointerup', release)
    listeners.add(target, 'pointercancel', release)
    listeners.add(target, 'lostpointercapture', release)
    takeDrag(target, ({ pointerId, part }) => {
      if (!this.#active || !options.accepts(part as Part)) return false
      this.#held = { pointerId, part: part as Part }
      return true
    })
  }

  public end(): void { this.#leave(releasePointer) }

  /** Ends for good, and leaves the pointer to the connection that takes the place of this one. */
  public disconnect(): void {
    this.#active = false
    this.#leave(retireDrag)
  }

  /** Lets the pointer go on with another part. */
  protected replace(change: (part: Part) => Part): void {
    if (this.#held !== null) this.#held = { ...this.#held, part: change(this.#held.part) }
  }

  readonly #press = (event: PointerEvent): void => {
    if (this.#held !== null || event.defaultPrevented || event.button !== 0 || event.isPrimary === false) return
    const part = this.#options.take(event), { pointerId } = event
    if (part === null) return
    this.#target.setPointerCapture?.(pointerId)
    this.#held = { pointerId, part }
    event.preventDefault()
    this.#options.press(part)
    // The application may have ended the drag when it heard of the press.
    this.#move(event)
  }

  readonly #move = (event: PointerEvent): void => {
    if (this.#held === null || event.pointerId !== this.#held.pointerId) return
    event.preventDefault()
    this.#options.move(this.#held.part, event)
  }

  #leave(end: typeof releasePointer): void {
    const held = this.#held
    this.#held = null
    if (held !== null) end(this.#target, held)
  }
}
