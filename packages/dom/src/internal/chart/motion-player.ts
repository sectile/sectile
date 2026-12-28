import type { StableID } from '@sectile/core'
import type { ChartController } from '@sectile/chart/controller'
import type { ChartFrame } from '@sectile/chart/frame'
import type { ChartCommand } from '@sectile/chart/interaction'
import type { ChartMotion, ChartMotionPlanner } from '@sectile/chart/motion'
import type { ChartProjection } from '@sectile/chart/projection'

type ViewPhase = Extract<ChartCommand, { type: 'view-phase' }>['phase']

/** Plays the motions of one chart. Its connection owns the animation frames and asks for each picture. */
export class ChartMotionPlayer<ID extends StableID> {
  readonly #plan: ChartMotionPlanner
  readonly #controller: ChartController<ID>
  readonly #window: Window
  readonly #reducedMotion: MediaQueryList | undefined
  #running: ChartMotion | null = null
  #view: ReturnType<ChartController<ID>['getSnapshot']>['state']['view'] | undefined
  #phase: ViewPhase | undefined

  public constructor(plan: ChartMotionPlanner, controller: ChartController<ID>, window: Window) {
    this.#plan = plan
    this.#controller = controller
    this.#window = window
    this.#reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')
  }

  public get moving(): boolean { return this.#running !== null }

  public observe(command: ChartCommand<ID>): void {
    if (command.type === 'view-phase' && command.changed) this.#phase = command.phase
  }

  /** Sets out for a projection. `navigating` says that a pointer holds the view. */
  public follow(previous: ChartProjection<ID> | null, next: ChartProjection<ID>, navigating: boolean): void {
    const view = this.#controller.getSnapshot().state.view
    const phase = view === this.#view ? undefined : this.#phase
    this.#view = view
    this.#phase = undefined
    if (previous === next) return
    const running = this.#running
    this.#running = null
    if (previous === null || this.#reducedMotion?.matches === true) return
    const definition = this.#controller.getDefinition?.()
    this.#running = this.#plan(previous, definition ? { ...next, definition } : next, {
      now: this.#window.performance.now(),
      running,
      view: navigating || (phase !== undefined && phase !== 'settled') ? 'moving' : phase,
    })
  }

  /** What to draw now. A motion that has arrived, or that a person no longer wants, leaves the projection itself. */
  public frame(projection: ChartProjection<ID>): ChartFrame {
    const now = this.#window.performance.now()
    if (this.#running !== null && (now >= this.#running.end || this.#reducedMotion?.matches === true)) this.#running = null
    return this.#running?.at(now) ?? projection
  }

  public stop(): void { this.#running = null }
}
