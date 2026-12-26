import type { CoreErrorCode, Result } from '@sectile/core'
import { createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import {
  createQuantityFieldController as createCoreQuantityFieldController,
  getQuantityFieldDisplayUnits,
  type QuantityFieldCommand,
  type QuantityFieldConfiguration as CoreQuantityFieldConfiguration,
  type QuantityFieldControlledValues,
  type QuantityFieldController as CoreQuantityFieldController,
  type QuantityFieldControllerOptions as CoreQuantityFieldControllerOptions,
  type QuantityFieldEvent,
  type QuantityFieldPolicies,
  type QuantityFieldState,
  type QuantityValue,
} from '@sectile/core/quantity-field'
import { unwrap } from '@sectile/core/result'
import type { RevisionSnapshot } from '@sectile/core/revision'
import { createMetricUnitSystem, createStandardUnitRegistry, createUSCustomaryUnitSystem } from '@sectile/core/units'
import { projectAccessibleLabel, writeAttributes } from './interaction/interaction.attributes.js'
import { unsupportedKey, type KeyboardInput } from './interaction/keyboard.js'
import { withPageConfiguration, type PageConfiguration, type PageConfigured } from './internal/page-configuration.js'
import { draftDetails, type FormControlIssueDetails } from './text/draft-validity.js'
import { readSubmittedText, toFieldKeyEvent, type FieldInputConnection, type FieldInputOptions, type FieldPageOptions } from './text/field-input.js'
import { DOMNumberInput, getNumberInputAttributes, readInputText } from './text/number-input.js'

export type {
  QuantityFieldControlledValues,
  QuantityFieldPolicies,
  QuantityFieldState,
  QuantityFieldValueChangeDetails,
  QuantityValue,
} from '@sectile/core/quantity-field'

export type StandardQuantityUnitSystem = 'metric' | 'us-customary' | 'all'

export interface QuantityFieldUnitSelectAttributesOptions { readonly label?: string; readonly disabled?: boolean }
/**
 * Accessibility attributes the quantity field connection projects on its unit select, for server rendering and
 * hydration. A read-only field still shows its amount in another unit, so the select is not a read-only one.
 */
export function getQuantityFieldUnitSelectAttributes(options: QuantityFieldUnitSelectAttributesOptions): Readonly<Record<string, string | undefined>> {
  // Inactive states are omitted, as for the quantity input's interaction projection.
  return Object.freeze({
    'aria-disabled': options.disabled === true ? 'true' : undefined,
    ...(options.label === undefined ? {} : { 'aria-label': `${options.label} unit` }),
  })
}

export function createStandardQuantityPolicies(
  canonicalUnit: string,
  unitSystem: StandardQuantityUnitSystem = 'all',
): QuantityFieldPolicies {
  const registry = createStandardUnitRegistry()
  return Object.freeze({
    registry,
    canonicalUnit,
    ...(unitSystem === 'all' ? {} : {
      unitSystem: unitSystem === 'metric' ? createMetricUnitSystem(registry) : createUSCustomaryUnitSystem(registry),
    }),
  })
}

/** What an application can change while the field is in use. What it leaves out takes its default. */
export interface QuantityFieldConfiguration extends CoreQuantityFieldConfiguration {
  readonly label?: string
}

export interface QuantityFieldControllerOptions
  extends QuantityFieldConfiguration, Omit<CoreQuantityFieldControllerOptions, keyof CoreQuantityFieldConfiguration> {}

export interface QuantityFieldController
  extends Omit<CoreQuantityFieldController<KeyboardInput, QuantityFieldCommand>, 'configure'>,
  PageConfigured<QuantityFieldConfiguration, QuantityFieldControlledValues, RevisionSnapshot<QuantityFieldState>> {
  /** What the input shows while nobody edits it: the settled number in the format, or a text that is still a draft. */
  getInputText(): string
  /** What a form reads now: the amount in the canonical unit as a plain decimal, or a text that names none as it is. */
  getSubmittedText(): string
}

/**
 * With a `format` in its policies the input shows a settled number in it, and the text to edit while it has the focus.
 * Its form reads the amount in the canonical unit as a plain decimal, whatever the input shows.
 */
export interface QuantityFieldConnectionOptions extends FieldInputOptions<QuantityFieldController>, UnitSelectOptions {}

interface UnitSelectOptions {
  readonly unitSelect?: HTMLSelectElement | undefined
  /** False when a rendering host owns the select's option nodes. Defaults to true. */
  readonly manageUnitOptions?: boolean | undefined
}

export type QuantityFieldOptions = QuantityFieldControllerOptions & FieldPageOptions & UnitSelectOptions

export type QuantityFieldQuantityChangeHandler = NonNullable<QuantityFieldOptions['onQuantityChange']>
export type QuantityFieldDisplayUnitChangeHandler = NonNullable<QuantityFieldOptions['onDisplayUnitChange']>
export type QuantityFieldInputStateChangeHandler = NonNullable<QuantityFieldOptions['onInputStateChange']>
export type QuantityFieldUpdateHandler = NonNullable<QuantityFieldOptions['onUpdate']>

export interface QuantityFieldConnection
  extends FieldInputConnection<QuantityFieldState, QuantityFieldEvent, QuantityFieldConfiguration, QuantityFieldControlledValues, CoreErrorCode> {
  getQuantity(): QuantityValue | null
  getDisplayUnit(): string
  /** Whether the input reports a text the field refused. An issue somebody else shows there is no answer to this. */
  isRefused(): boolean
}

export function createQuantityFieldController(options: QuantityFieldControllerOptions): Result<QuantityFieldController> {
  const page: PageConfiguration<QuantityFieldConfiguration> = { current: options }
  const created = createCoreQuantityFieldController<KeyboardInput, QuantityFieldCommand>(options, {
    toEvent: toFieldKeyEvent,
    toEffect: (command) => command,
    unsupported: unsupportedKey,
  })
  if (!created.ok) return created
  const { value: controller } = created
  return { ok: true, value: withPageConfiguration({
    ...controller,
    getInputText: () => readInputText(controller, page.current.policies.format),
    getSubmittedText: () => readSubmittedText(controller, ({ quantity }) => quantity, ({ value }) => value),
  }, page) }
}

/** Accessibility attributes the quantity field connection projects on its input, for server rendering and hydration. */
export function getQuantityFieldInputAttributes(controller: QuantityFieldController): Readonly<Record<string, string | undefined>> {
  return getNumberInputAttributes(controller, controller.configuration.policies.evaluator === undefined ? 'decimal' : 'text')
}

/** Connects a quantity field to its input and to the select of its unit. */
export function connectQuantityField(options: QuantityFieldConnectionOptions): QuantityFieldConnection {
  return new DOMQuantityField(options)
}

export function createQuantityField(options: QuantityFieldOptions): FacadeConnection<QuantityFieldConnection> {
  return unwrap(tryCreateQuantityField(options))
}

export function tryCreateQuantityField(options: QuantityFieldOptions): Result<FacadeConnection<QuantityFieldConnection>> {
  return createFacadeConnection(options, (
    { input, message, onUpdate, unitSelect, manageUnitOptions, ...rules }: QuantityFieldOptions,
  ): Result<QuantityFieldConnection> => {
    const controller = createQuantityFieldController(rules)
    return controller.ok
      ? { ok: true, value: connectQuantityField({ controller: controller.value, input, message, onUpdate, unitSelect, manageUnitOptions }) }
      : controller
  })
}

const LABELS: WeakMap<HTMLElement, string> = /* @__PURE__ */ new WeakMap()

class DOMQuantityField extends DOMNumberInput<QuantityFieldController, QuantityFieldEvent> implements QuantityFieldConnection {
  readonly #select: HTMLSelectElement | undefined
  readonly #ownsUnits: boolean
  /** What the options of the select were made for. */
  #listed: { readonly policies: QuantityFieldPolicies; readonly unit: string } | undefined
  /** Whether the page itself requires a text, while a rule asks for one. */
  #authoredRequired: boolean | undefined

  public constructor(options: QuantityFieldConnectionOptions) {
    super(options)
    const { unitSelect, manageUnitOptions } = options
    this.#select = unitSelect
    this.#ownsUnits = manageUnitOptions !== false
    this.listeners.add(unitSelect, 'change', () => {
      // A refused unit does not stay in the select.
      if (unitSelect !== undefined && !this.handleEvent({ type: 'set-display-unit', unit: unitSelect.value })) this.project()
    })
    this.connect()
  }

  public getQuantity(): QuantityValue | null { return this.getSnapshot().state.quantity }
  public getDisplayUnit(): string { return this.getSnapshot().state.displayUnit }
  public isRefused(): boolean { return this.isReported }

  public hold(): string { return this.getQuantity()?.value ?? '' }
  protected attributes(): Readonly<Record<string, string | undefined>> { return getQuantityFieldInputAttributes(this.controller) }

  protected describe(): FormControlIssueDetails {
    const { policies } = this.controller.configuration
    // The bounds are canonical, and a converted one can be rounded, so they are named only beside the canonical unit.
    return draftDetails(this.getDisplayUnit() === policies.canonicalUnit ? policies : undefined, (bound) => policies.format?.format(bound) ?? bound)
  }

  protected override project(): void {
    const { label, policies } = this.controller.configuration, select = this.#select, unit = this.getDisplayUnit()
    // The form asks for an amount that the rules require, also before anybody typed one.
    if (policies.required === true) {
      this.#authoredRequired ??= this.input.required
      this.input.required = true
    } else if (this.#authoredRequired !== undefined) {
      this.input.required = this.#authoredRequired
      this.#authoredRequired = undefined
    }
    if (select === undefined) return
    if (this.#ownsUnits && (this.#listed?.policies !== policies || this.#listed.unit !== unit)) {
      this.#listed = { policies, unit }
      select.replaceChildren(...getQuantityFieldDisplayUnits(policies, unit).flatMap((id) => {
        const named = policies.registry.get(id)
        if (named === null) return []
        const option = select.ownerDocument.createElement('option')
        option.value = named.id
        option.textContent = named.symbol
        return [option]
      }))
    }
    select.value = unit
    select.disabled = this.controller.getInteraction().disabled
    const { 'aria-label': name, ...attributes } = getQuantityFieldUnitSelectAttributes({ disabled: select.disabled, ...(label === undefined ? {} : { label }) })
    writeAttributes(select, attributes)
    projectAccessibleLabel(select, LABELS, () => name)
  }
}
