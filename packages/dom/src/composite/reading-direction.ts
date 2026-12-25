/** The reading direction of a control whose arrows follow it. Core knows only what an arrow means, not where it points. */
import type { Result } from '@sectile/core'
import { horizontalArrow, type ReadingDirection } from '../interaction/keyboard.js'

/** What a page adds to the configuration of a control. */
export interface PageConfiguration {
  /** Without it the arrows read from left to right, and the direction of the page is left as it is. */
  readonly direction?: ReadingDirection
}

export interface PageController<Configuration, Values, Snapshot> {
  readonly direction: ReadingDirection | undefined
  configure(configuration: Configuration & PageConfiguration, values?: Values): Result<Snapshot>
}

/** The direction that is in place now, which the keys of the controller are read by. */
export interface PageDirection { current: ReadingDirection | undefined }

/** Lets a controller take a new direction together with its other items and rules. */
export function withDirection<Configuration, Values, Snapshot, Controller extends object>(
  controller: Controller & { configure(configuration: Configuration, values?: Values): Result<Snapshot> },
  direction: PageDirection,
  adapt: (configuration: Configuration) => Configuration = (configuration) => configuration,
): Omit<Controller, 'configure'> & PageController<Configuration, Values, Snapshot> {
  const configure = (configuration: Configuration & PageConfiguration, values?: Values): Result<Snapshot> => {
    // What is shown of the new rules reads the new direction, and it stays when the owner fails then.
    const previous = direction.current
    direction.current = configuration.direction
    const result = controller.configure(adapt(configuration), values)
    if (!result.ok) direction.current = previous
    return result
  }
  return Object.freeze(Object.defineProperties({}, {
    ...Object.getOwnPropertyDescriptors(controller),
    configure: { value: configure, enumerable: true },
    direction: { get: () => direction.current, enumerable: true },
  })) as Omit<Controller, 'configure'> & PageController<Configuration, Values, Snapshot>
}

/** The direction as an option, which is left out where nobody named one. */
export function directionOf({ direction }: { readonly direction: ReadingDirection | undefined }): PageConfiguration {
  return direction === undefined ? {} : { direction }
}

/** The arrow that points this way for a reader of the page. */
export function readArrow(key: string, direction: ReadingDirection | undefined): 'left' | 'right' | null {
  const step = horizontalArrow(key, direction)
  return step === null ? null : step === 'next' ? 'right' : 'left'
}
