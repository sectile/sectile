/** A pointer that moves the thumbs of a control along a track. */
import type { ReadingDirection } from '../interaction/keyboard.js'
import { releasePointer, retireDrag, takeDrag, type ConnectionListeners } from './connection-listeners.js'

export interface TrackLayout {
  readonly orientation?: 'horizontal' | 'vertical'
  readonly direction?: ReadingDirection
}

/**
 * Where a pointer is along a track, from 0 at the lower end to 1 at the upper one, and further where it is beyond them.
 * The values of a vertical track grow upwards, or `downwards`. Null for a track that takes no room.
 */
export function readTrackPosition(
  track: HTMLElement, { clientX, clientY }: PointerEvent, { orientation, direction, downwards = false }: TrackLayout & { readonly downwards?: boolean },
): number | null {
  const { left, right, top, bottom, width, height } = track.getBoundingClientRect()
  if (orientation === 'vertical') return height > 0 ? (downwards ? clientY - top : bottom - clientY) / height : null
  return width > 0 ? (direction === 'rtl' ? right - clientX : clientX - left) / width : null
}

export interface TrackDragOptions<Part> {
  /** Reads the position of a pointer on the track, or null while there is none. */
  readonly position: (event: PointerEvent) => number | null
  /**
   * What a press takes hold of, or null for nothing. `at` is where the pressed thumb stands. It keeps its distance to
   * the pointer, so the press itself moves nothing. Without it the part comes to the pointer.
   */
  readonly take: (event: PointerEvent, position: number) => { readonly part: Part; readonly at?: number } | null
  /** Answers a press, once the pointer is captured. */
  readonly press: (part: Part) => void
  /** Moves the part to a position, which may lie beyond the ends of the track. */
  readonly move: (part: Part, position: number) => void
  /** Whether the control still has the part that the connection before this one held. */
  readonly accepts: (part: Part) => boolean
}

interface Grip<Part> {
  readonly part: Part
  /** How far the pointer is from where the part stands. */
  readonly offset: number
}

/** Owns one pointer from its press to its release, also over the connection that takes the place of this one. */
export class TrackDrag<Part> {
  readonly #target: HTMLElement
  readonly #options: TrackDragOptions<Part>
  #held: { readonly pointerId: number; readonly part: Grip<Part> } | null = null
  #active = true

  public constructor(listeners: ConnectionListeners, target: HTMLElement, options: TrackDragOptions<Part>) {
    this.#target = target
    this.#options = options
    const release = (event: PointerEvent): void => { if (event.pointerId === this.#held?.pointerId) this.end() }
    listeners.add(target, 'pointerdown', this.#press)
    listeners.add(target, 'pointermove', this.#move)
    listeners.add(target, 'pointerup', release)
    listeners.add(target, 'pointercancel', release)
    listeners.add(target, 'lostpointercapture', release)
    takeDrag(target, ({ pointerId, part }) => {
      const grip = part as Grip<Part>
      if (!this.#active || !options.accepts(grip.part)) return false
      this.#held = { pointerId, part: grip }
      return true
    })
  }

  /** Lets the pointer go on with another part. */
  public hold(part: Part): void {
    if (this.#held !== null) this.#held = { ...this.#held, part: { ...this.#held.part, part } }
  }

  public end(): void { this.#leave(releasePointer) }

  /** Ends for good, and leaves the pointer to the connection that takes the place of this one. */
  public disconnect(): void {
    this.#active = false
    this.#leave(retireDrag)
  }

  readonly #press = (event: PointerEvent): void => {
    if (this.#held !== null || event.defaultPrevented || event.button !== 0 || event.isPrimary === false) return
    const { position: read, take, press, move } = this.#options
    const position = read(event), taken = position === null ? null : take(event, position)
    if (position === null || taken === null) return
    const { part, at } = taken, { pointerId } = event
    this.#target.setPointerCapture?.(pointerId)
    this.#held = { pointerId, part: { part, offset: at === undefined ? 0 : position - at } }
    event.preventDefault()
    press(part)
    // The application may have ended the drag when it heard of the press.
    if (at === undefined && this.#held?.pointerId === pointerId) move(part, position)
  }

  readonly #move = (event: PointerEvent): void => {
    if (this.#held === null || event.pointerId !== this.#held.pointerId) return
    event.preventDefault()
    const { part, offset } = this.#held.part, position = this.#options.position(event)
    if (position !== null) this.#options.move(part, position - offset)
  }

  #leave(end: typeof releasePointer): void {
    const held = this.#held
    this.#held = null
    if (held !== null) end(this.#target, held)
  }
}
