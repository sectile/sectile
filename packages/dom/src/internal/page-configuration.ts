/** What a page needs to know of a control beside its rules, such as names, changes together with them. */
import type { Result } from '@sectile/core'

export interface PageConfigured<Configuration, Values, Snapshot> {
  /** What is in place now. */
  readonly configuration: Configuration
  configure(configuration: Configuration, values?: Values): Result<Snapshot>
}

/** The configuration that is in place now, which the keys of the controller are read by. */
export interface PageConfiguration<Configuration> { current: Configuration }

/**
 * Lets a controller keep everything that the page was configured with, not only what its rules need. `facts` are what
 * the page needs to know as well and what never changes.
 */
export function withPageConfiguration<Configuration, Values, Snapshot, Controller extends object, Facts extends object = object>(
  controller: Controller & { configure(configuration: Configuration, values?: Values): Result<Snapshot> },
  page: PageConfiguration<Configuration>,
  facts?: Facts,
): Omit<Controller, 'configure'> & PageConfigured<Configuration, Values, Snapshot> & Facts {
  const configure = (next: Configuration, values?: Values): Result<Snapshot> => {
    // An owner may read what is in place as soon as it hears of a change, and it stays when the owner fails then.
    const previous = page.current
    page.current = next
    const result = controller.configure(next, values)
    if (!result.ok) page.current = previous
    return result
  }
  return Object.freeze(Object.defineProperties({ ...facts }, {
    ...Object.getOwnPropertyDescriptors(controller),
    configure: { value: configure, enumerable: true },
    configuration: { get: () => page.current, enumerable: true },
  })) as Omit<Controller, 'configure'> & PageConfigured<Configuration, Values, Snapshot> & Facts
}
