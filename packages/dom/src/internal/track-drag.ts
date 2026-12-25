/** A pointer that moves the thumbs of a control along a track. */
import type { ReadingDirection } from '../interaction/keyboard.js'
import type { ConnectionListeners } from './connection-listeners.js'
import { HeldPointer } from './held-pointer.js'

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
  /** How far the pointer is from where the part stands, or null for a part that comes to the pointer. */
  readonly offset: number | null
}

/** Moves one part along a track from the press of a pointer to its release. */
export class TrackDrag<Part> extends HeldPointer<Grip<Part>> {
  public constructor(listeners: ConnectionListeners, target: HTMLElement, options: TrackDragOptions<Part>) {
    const { position: read, take, press, move, accepts } = options
    super(listeners, target, {
      take: (event) => {
        const position = read(event), taken = position === null ? null : take(event, position)
        if (position === null || taken === null) return null
        return { part: taken.part, offset: taken.at === undefined ? null : position - taken.at }
      },
      press: ({ part }) => { press(part) },
      move: ({ part, offset }, event) => {
        if (offset !== null && event.type === 'pointerdown') return
        const position = read(event)
        if (position !== null) move(part, position - (offset ?? 0))
      },
      accepts: ({ part }) => accepts(part),
    })
  }

  /** Lets the pointer go on with another part. */
  public hold(part: Part): void { this.replace((grip) => ({ ...grip, part })) }
}
