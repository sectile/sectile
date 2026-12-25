/** Tells an application of accepted changes in the order in which they were made, also when its callbacks make more. */
import type { SectileError } from '../../shared.js'
import { attempt, resourceError, throwAll } from './foundation.js'

/** How deep changes can be made from the callbacks of other ones, and how many one change can lead to in all. */
const MAX_DEPTH = 100
const MAX_FOLLOWING = 10_000

type Step = () => void

/** What an accepted change has to say. */
export interface Publication {
  /** Shows the new state. It runs at once, before anything is told. */
  readonly show?: readonly Step[] | undefined
  /** What the control does for the change and what the application has to hear of it, in this order. */
  readonly tell?: readonly Step[] | undefined
  /** Runs once all of it is told, after everything that the application did meanwhile. */
  readonly complete?: Step | undefined
}

interface OpenPublication {
  readonly tell: readonly Step[]
  readonly errors: unknown[]
  next: number
}

/**
 * Keeps the order of one control. An application can make a change from inside a callback. What the running change still
 * has to say is said first, then the new one is worked out and told completely, and only then the callback goes on. So
 * each callback hears of every change once and in order, and the sender has its answer at once.
 *
 * Every step runs, also after one that failed. The failures of a change go to whoever made it.
 */
export class Publisher {
  readonly #open: OpenPublication[] = []
  #following = 0
  #computing = false

  /** Why a change cannot be made now, or null. One that has nothing to say leads to no others, so it is not counted. */
  public refusal({ tell, complete }: Publication = { tell: [] }): SectileError | null {
    if (this.#computing) return {
      class: 'transition-rejection', code: 'controller-busy', message: 'The control is working out another change.',
    }
    const silent = tell === undefined && complete === undefined
    if (silent || (this.#open.length < MAX_DEPTH && this.#following < MAX_FOLLOWING)) return null
    return resourceError('change-ceiling-exceeded', 'The callbacks of one change led to too many others.', {
      maxDepth: MAX_DEPTH, maxFollowing: MAX_FOLLOWING,
    })
  }

  /** Works out a change. Rules of the application run here, and a change that they make is refused. */
  public compute<Value>(run: () => Value): Value {
    const outer = this.#computing
    this.#computing = true
    try { return run() }
    finally { this.#computing = outer }
  }

  /** Says what the running changes still have to say. It comes before the state is read for the next change. */
  public settle(): void {
    if (this.#computing) return
    // A change that an owner made meanwhile waits behind the older ones, so the oldest goes first.
    for (const publication of this.#open) {
      while (publication.next < publication.tell.length) {
        const step = publication.tell[publication.next] as Step
        publication.next += 1
        attempt(publication.errors, step)
      }
    }
  }

  /** Says what a change has to say, and then throws what failed. */
  public publish({ show, tell, complete }: Publication): void {
    const errors: unknown[] = []
    show?.forEach((step) => { attempt(errors, step) })
    if (tell !== undefined || complete !== undefined) {
      if (this.#open.length > 0) this.#following += 1
      this.#open.push({ tell: tell ?? [], errors, next: 0 })
      if (tell !== undefined) this.settle()
      if (complete !== undefined) attempt(errors, complete)
      this.#open.pop()
      if (this.#open.length === 0) this.#following = 0
    }
    throwAll(errors)
  }
}
