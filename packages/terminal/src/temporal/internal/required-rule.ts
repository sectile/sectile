/** The rule that a terminal application gives beside the others, because nearly every field and picker has it. */
export interface RequiredConfiguration {
  /** Takes the place of `required` in the policies. */
  readonly required?: boolean
}

/** The configuration with `required` among its policies, where Temporal looks for it. */
export function withRequiredRule<Configuration>(configuration: Configuration & RequiredConfiguration): Configuration & RequiredConfiguration {
  const { required, policies } = configuration as RequiredConfiguration & { readonly policies?: object }
  return required === undefined ? configuration : { ...configuration, policies: { ...policies, required } }
}

interface Configured<Configuration, Values, Outcome> { configure(configuration: Configuration, values?: Values): Outcome }

/** A controller that finds `required` where an application gives it. */
export function configuredWithRequired<Configuration, Values, Outcome, Controller extends Configured<Configuration, Values, Outcome>>(
  controller: Controller & Configured<Configuration, Values, Outcome>,
): Controller & Configured<Configuration & RequiredConfiguration, Values, Outcome> {
  return {
    ...controller,
    configure: (configuration: Configuration & RequiredConfiguration, values?: Values) => controller.configure(withRequiredRule(configuration), values),
  }
}
