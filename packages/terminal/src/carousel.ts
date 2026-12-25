import type { Result, StableID } from '@sectile/core'
import { createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import {
  createCarouselController,
  createCarouselRotation,
  type CarouselAutoplay,
  type CarouselConfiguration as CoreCarouselConfiguration,
  type CarouselControlledValues,
  type CarouselController,
  type CarouselControllerOptions,
  type CarouselEvent,
  type CarouselMove,
  type CarouselPosition,
  type CarouselRotation,
  type CarouselScheduler,
  type CarouselState,
} from '@sectile/core/carousel'
import { unwrap } from '@sectile/core/result'
import type { RevisionSnapshot } from '@sectile/core/revision'
import { unsupportedKey } from './choice/terminal-choice.js'
import { TerminalConfiguredControl, type TerminalConfiguredConnection } from './composite/terminal-control.js'
import type { TerminalKeyboardInput } from './keyboard.js'

export type { CarouselControlledValues, CarouselScheduler } from '@sectile/core/carousel'

export interface CarouselAutoplayOptions extends CarouselAutoplay {
  /** Counts the time that a slide stays. Defaults to the timers of the process. */
  readonly scheduler?: CarouselScheduler
}

/** What an owner can change while the carousel is in use. What it leaves out takes its default. */
export interface CarouselConfiguration<ID extends StableID = StableID> extends Omit<CoreCarouselConfiguration<ID>, 'autoplay'> {
  readonly autoplay?: boolean | CarouselAutoplayOptions
  /** Which arrows move between the slides. Defaults to `horizontal`. */
  readonly orientation?: 'horizontal' | 'vertical'
}

export interface CarouselOptions<ID extends StableID = StableID>
  extends CarouselConfiguration<ID>, Omit<CarouselControllerOptions<ID>, keyof CoreCarouselConfiguration<ID>> {
  readonly onUpdate?: () => void
}

export type CarouselValueChangeHandler<ID extends StableID = StableID> = NonNullable<CarouselOptions<ID>['onValueChange']>
export type CarouselPausedChangeHandler<ID extends StableID = StableID> = NonNullable<CarouselOptions<ID>['onPausedChange']>
export type CarouselUpdateHandler<ID extends StableID = StableID> = NonNullable<CarouselOptions<ID>['onUpdate']>

export interface CarouselConnection<ID extends StableID = StableID> extends TerminalConfiguredConnection<
  CarouselEvent<ID>, CarouselState<ID>, CarouselConfiguration<ID>, CarouselControlledValues<ID>
> {
  getPosition(): CarouselPosition
  /** Ends the rotation for good. */
  disconnect(): void
}

export function createCarousel<ID extends StableID>(options: CarouselOptions<ID>): FacadeConnection<CarouselConnection<ID>> {
  return unwrap(tryCreateCarousel(options))
}

export function tryCreateCarousel<ID extends StableID>(options: CarouselOptions<ID>): Result<FacadeConnection<CarouselConnection<ID>>> {
  return createFacadeConnection(options, (connected: CarouselOptions<ID>): Result<CarouselConnection<ID>> => {
    const terminal: { current: CarouselConfiguration<ID> } = { current: connected }
    const controller = createCarouselController<ID, TerminalKeyboardInput, never>(connected, {
      toEvent: (input) => toCarouselEvent<ID>(input, terminal.current),
      toEffect: (command) => command,
      unsupported: unsupportedKey,
    })
    return controller.ok ? { ok: true, value: new TerminalCarousel(controller.value, terminal, connected.onUpdate) } : controller
  })
}

function toCarouselEvent<ID extends StableID>(
  { key, altKey, ctrlKey }: TerminalKeyboardInput,
  { orientation }: CarouselConfiguration<ID>,
): CarouselEvent<ID> | null {
  if (altKey === true || ctrlKey === true) return null
  if (key === 'space') return 'toggle-pause'
  const vertical = orientation === 'vertical'
  const move: CarouselMove<ID> | null = key === (vertical ? 'down' : 'right') ? 'next'
    : key === (vertical ? 'up' : 'left') ? 'previous'
      : key === 'home' ? 'first' : key === 'end' ? 'last' : null
  return move === null ? null : { type: 'interact', move }
}

const PROCESS_TIMERS: CarouselScheduler = {
  schedule: (callback, delayMs) => globalThis.setTimeout(callback, delayMs),
  cancel: (token) => { globalThis.clearTimeout(token as ReturnType<typeof setTimeout>) },
}

class TerminalCarousel<ID extends StableID>
  extends TerminalConfiguredControl<
    CarouselEvent<ID>, CarouselState<ID>, never, CarouselConfiguration<ID>, CarouselControlledValues<ID>,
    CarouselController<ID, TerminalKeyboardInput, never>
  >
  implements CarouselConnection<ID> {
  /** What is in place now, together with what only a terminal needs to know. */
  readonly #terminal: { current: CarouselConfiguration<ID> }
  readonly #rotation: CarouselRotation

  public constructor(
    controller: CarouselController<ID, TerminalKeyboardInput, never>,
    terminal: { current: CarouselConfiguration<ID> },
    onUpdate: (() => void) | undefined,
  ) {
    super({ controller, ...(onUpdate === undefined ? {} : { onUpdate }) }, (input) => toCarouselEvent(input, terminal.current))
    this.#terminal = terminal
    this.#rotation = createCarouselRotation(controller, () => {
      const { autoplay } = terminal.current
      return (typeof autoplay === 'object' ? autoplay.scheduler : undefined) ?? PROCESS_TIMERS
    }, () => { this.handleEvent('next') })
    this.#rotation.update()
  }

  public getPosition(): CarouselPosition { return this.controller.getPosition() }

  public override configure(
    configuration: CarouselConfiguration<ID>, values?: CarouselControlledValues<ID>,
  ): Result<RevisionSnapshot<CarouselState<ID>>> {
    const previous = this.#terminal.current
    this.#terminal.current = configuration
    const result = super.configure(configuration, values)
    if (!result.ok) this.#terminal.current = previous
    return result
  }

  public disconnect(): void { this.#rotation.stop() }

  protected override change<Value>(step: () => Value): Value {
    try { return super.change(step) }
    finally { this.#rotation.update() }
  }
}
