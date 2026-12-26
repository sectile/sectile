/** What a page needs to know of a control beside its rules, such as names, changes together with them. */
import type { CoreErrorCode, Result } from '@sectile/core'

export interface PageConfigured<Configuration, Values, Snapshot, Code extends string = CoreErrorCode> {
  /** What is in place now. */
  readonly configuration: Configuration
  configure(configuration: Configuration, values?: Values): Result<Snapshot, Code>
}

/** The configuration that is in place now, which the keys of the controller are read by. */
export interface PageConfiguration<Configuration> { current: Configuration }

/** The configuration with `required` among its policies, where the rules of a control look for it. */
export function withRequiredPolicy<Configuration extends { readonly required?: boolean; readonly policies?: object }>(configuration: Configuration): Configuration {
  const { required, policies } = configuration
  return required === undefined ? configuration : { ...configuration, policies: { ...policies, required } }
}

/**
 * Lets a controller keep everything that the page was configured with, not only what its rules need. `facts` are what
 * the page needs to know as well and what never changes.
 */
export function withPageConfiguration<
  Configuration, Values, Snapshot, Controller extends object, Facts extends object = object, Code extends string = CoreErrorCode,
>(
  controller: Controller & { configure(configuration: Configuration, values?: Values): Result<Snapshot, Code> },
  page: PageConfiguration<Configuration>,
  facts?: Facts,
): Omit<Controller, 'configure'> & PageConfigured<Configuration, Values, Snapshot, Code> & Facts {
  const configure = (next: Configuration, values?: Values): Result<Snapshot, Code> => {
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
  })) as Omit<Controller, 'configure'> & PageConfigured<Configuration, Values, Snapshot, Code> & Facts
}
