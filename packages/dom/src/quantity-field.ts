import { createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime';
import { unwrap } from '@sectile/core/result';
import type { Result } from '@sectile/core';
import {
  applyQuantityFieldEvent,
  getQuantityFieldDisplayUnits,
  tryCreateQuantityFieldState,
  type QuantityFieldCommand,
  type QuantityFieldEvent,
  type QuantityFieldPolicies,
  type QuantityFieldState,
  type QuantityValue,
} from '@sectile/core/quantity-field';
export type { QuantityFieldPolicies, QuantityValue } from '@sectile/core/quantity-field';
import type { RevisionSnapshot } from '@sectile/core/revision';
import { sameTextEditingState, type TextEditingState } from '@sectile/core/text';
import { createSemanticController, type SemanticController } from '@sectile/core/adapter-runtime';
import { setInteractionAttributes } from './interaction/interaction.attributes.js';
import { DOMTextElementBinding } from './text/element-binding.js';
import { cancelDraftOnEscape, settleDraftOnBlur } from './text/draft-settlement.js';
import { synchronizeControlledFieldInput, synchronizeFieldInputSelection } from './text/controlled-input.js';
import { toTextEvent, type TextInput } from './text.js';
import {
  createImperialUnitSystem,
  createMetricUnitSystem,
  createStandardUnitRegistry,
} from '@sectile/core/units';

export interface QuantityFieldValueChangeDetails {
  readonly value: QuantityValue | null;
  readonly expression: string;
  readonly displayUnit: string;
}

export type StandardQuantityUnitSystem = 'metric' | 'imperial' | 'all';

export interface QuantityFieldUnitSelectAttributesOptions { readonly label?: string; readonly disabled?: boolean; readonly readOnly?: boolean }
/** Accessibility attributes the quantity field connection projects on its unit select, for server rendering and hydration. */
export function getQuantityFieldUnitSelectAttributes(options: QuantityFieldUnitSelectAttributesOptions): Readonly<Record<string, string | undefined>> {
  // Inactive states are omitted, as for the quantity input's interaction projection.
  return Object.freeze({
    'aria-disabled': options.disabled === true ? 'true' : undefined, 'aria-readonly': options.readOnly === true ? 'true' : undefined,
    ...(options.label === undefined ? {} : { 'aria-label': `${options.label} unit` }),
  });
}

export function createStandardQuantityPolicies(
  canonicalUnit: string,
  unitSystem: StandardQuantityUnitSystem = 'all',
): QuantityFieldPolicies {
  const registry = createStandardUnitRegistry();
  const profile = unitSystem === 'metric'
    ? createMetricUnitSystem(registry)
    : unitSystem === 'imperial'
      ? createImperialUnitSystem(registry)
      : undefined;
  return Object.freeze({
    registry,
    canonicalUnit,
    ...(profile === undefined ? {} : { unitSystem: profile }),
  });
}

export interface QuantityFieldOptions {
  readonly input: HTMLInputElement;
  readonly unitSelect?: HTMLSelectElement;
  /** False when a rendering host owns the select's option nodes. Defaults to true. */
  readonly manageUnitOptions?: boolean;
  readonly policies: QuantityFieldPolicies;
  readonly quantity?: QuantityValue | null;
  readonly defaultQuantity?: QuantityValue | null;
  readonly displayUnit?: string;
  readonly defaultDisplayUnit?: string;
  readonly inputState?: TextEditingState;
  readonly defaultInputState?: TextEditingState;
  readonly disabled?: boolean;
  readonly readOnly?: boolean;
  readonly label?: string;
  readonly onQuantityChange?: (details: QuantityFieldValueChangeDetails) => void;
  readonly onDisplayUnitChange?: (unit: string) => void;
  readonly onInputStateChange?: (value: TextEditingState) => void;
  readonly onUpdate?: () => void;
}

export type QuantityFieldQuantityChangeHandler = NonNullable<QuantityFieldOptions['onQuantityChange']>;
export type QuantityFieldDisplayUnitChangeHandler = NonNullable<QuantityFieldOptions['onDisplayUnitChange']>;
export type QuantityFieldInputStateChangeHandler = NonNullable<QuantityFieldOptions['onInputStateChange']>;
export type QuantityFieldUpdateHandler = NonNullable<QuantityFieldOptions['onUpdate']>;

export interface QuantityFieldControlledValues {
  readonly quantity?: QuantityValue | null;
  readonly displayUnit?: string;
  readonly inputState?: TextEditingState;
}

export interface QuantityFieldConnection {
  getSnapshot(): RevisionSnapshot<QuantityFieldState>;
  getText(): string;
  getQuantity(): QuantityValue | null;
  getDisplayUnit(): string;
  syncControlledValues(values: QuantityFieldControlledValues): Result<RevisionSnapshot<QuantityFieldState>>;
  handleEvent(event: QuantityFieldEvent): boolean;
  refresh(): void;
  disconnect(): void;
}

export function createQuantityField(options: QuantityFieldOptions): FacadeConnection<QuantityFieldConnection> {
  return unwrap(tryCreateQuantityField(options));
}

export function tryCreateQuantityField(options: QuantityFieldOptions): Result<FacadeConnection<QuantityFieldConnection>> {
  return createFacadeConnection(options, tryCreateQuantityFieldConnection);
}

function tryCreateQuantityFieldConnection(options: QuantityFieldOptions): Result<QuantityFieldConnection> {
  const quantityControlled = options.quantity !== undefined;
  const displayUnitControlled = options.displayUnit !== undefined;
  const inputControlled = options.inputState !== undefined;
  const runtime = createSemanticController<QuantityFieldState, QuantityFieldEvent, QuantityFieldCommand, QuantityFieldCommand>({
    initial: tryCreateQuantityFieldState(
      options.policies,
      options.quantity !== undefined ? options.quantity : options.defaultQuantity ?? null,
      options.displayUnit ?? options.defaultDisplayUnit,
      options.inputState !== undefined ? options.inputState : options.defaultInputState,
    ),
    reducer: (state, event) => applyQuantityFieldEvent(state, event, options.policies),
    reconcile: (previous, proposed) => tryCreateQuantityFieldState(
      options.policies,
      quantityControlled ? previous.quantity : proposed.quantity,
      displayUnitControlled ? previous.displayUnit : proposed.displayUnit,
      inputControlled ? previous.inputState : proposed.inputState,
    ),
    notify: [
      (previous, proposed) => {
        if (previous.displayUnit !== proposed.displayUnit) options.onDisplayUnitChange?.(proposed.displayUnit);
      },
      (previous, proposed) => {
        if (!sameTextEditingState(previous.inputState, proposed.inputState)) options.onInputStateChange?.(proposed.inputState);
      },
    ],
    toEffect: (command) => command,
    interaction: options,
    interactionIntent: (event) => typeof event === 'object' && event.type === 'set-display-unit' ? 'navigate' : 'mutate',
  });
  return runtime.ok
    ? { ok: true, value: new DOMQuantityField(options, runtime.value, quantityControlled, displayUnitControlled, inputControlled) }
    : runtime;
}

class DOMQuantityField implements QuantityFieldConnection {
  readonly #options: QuantityFieldOptions;
  readonly #runtime: SemanticController<QuantityFieldState, QuantityFieldEvent, QuantityFieldCommand>;
  readonly #quantityControlled: boolean;
  readonly #displayUnitControlled: boolean;
  readonly #inputControlled: boolean;
  readonly #binding: DOMTextElementBinding;
  readonly #keydown = (event: KeyboardEvent): void => {
    if (event.defaultPrevented || this.#binding.isComposing || event.isComposing) return;
    if (event.key === 'Enter') { event.preventDefault(); this.handleEvent('commit'); }
    else if (event.key === 'Escape') {
      cancelDraftOnEscape(event, !this.#options.disabled && !this.#options.readOnly && this.#hasDraft(), () => this.handleEvent('cancel'));
    }
  };
  readonly #blur = (): void => {
    if (this.#binding.isComposing || !this.#hasDraft()) return;
    settleDraftOnBlur(() => this.handleEvent('commit'), () => this.handleEvent('cancel'));
  };
  #hasDraft(): boolean {
    const { quantity, displayUnit } = this.getSnapshot().state;
    const accepted = tryCreateQuantityFieldState(this.#options.policies, quantity, displayUnit);
    return accepted.ok && this.#binding.hasDraft(accepted.value.inputState.snapshot.text);
  }
  readonly #unitChange = (): void => {
    const unit = this.#options.unitSelect?.value;
    if (unit !== undefined) this.handleEvent({ type: 'set-display-unit', unit });
  };

  public constructor(
    options: QuantityFieldOptions,
    runtime: SemanticController<QuantityFieldState, QuantityFieldEvent, QuantityFieldCommand>,
    quantityControlled: boolean,
    displayUnitControlled: boolean,
    inputControlled: boolean,
  ) {
    this.#options = options;
    this.#runtime = runtime;
    this.#quantityControlled = quantityControlled;
    this.#displayUnitControlled = displayUnitControlled;
    this.#inputControlled = inputControlled;
    this.#binding = new DOMTextElementBinding({
      element: options.input,
      getState: () => this.getSnapshot().state.inputState,
      dispatch: (input) => this.#handleTextInput(input),
    });
    options.input.addEventListener('keydown', this.#keydown);
    options.input.addEventListener('blur', this.#blur);
    options.unitSelect?.addEventListener('change', this.#unitChange);
    this.refresh();
  }

  public getSnapshot(): RevisionSnapshot<QuantityFieldState> { return this.#runtime.getSnapshot(); }
  public getText(): string { return this.getSnapshot().state.inputState.snapshot.text; }
  public getQuantity(): QuantityValue | null { return this.getSnapshot().state.quantity; }
  public getDisplayUnit(): string { return this.getSnapshot().state.displayUnit; }

  public syncControlledValues(values: QuantityFieldControlledValues): Result<RevisionSnapshot<QuantityFieldState>> {
    if (this.#quantityControlled !== (values.quantity !== undefined)
      || this.#displayUnitControlled !== (values.displayUnit !== undefined)
      || this.#inputControlled !== (values.inputState !== undefined)) {
      return { ok: false, error: { class: 'construction', code: 'controlled-shape-mismatch', message: 'Controlled quantity field values must preserve their construction-time shape.' } };
    }
    const state = this.getSnapshot().state;
    const quantity = this.#quantityControlled ? values.quantity as QuantityValue | null : state.quantity;
    const displayUnit = this.#displayUnitControlled ? values.displayUnit as string : state.displayUnit;
    const previousCommitted = tryCreateQuantityFieldState(
      this.#options.policies,
      state.quantity,
      state.displayUnit,
    );
    if (!previousCommitted.ok) return previousCommitted;
    const nextCommitted = tryCreateQuantityFieldState(
      this.#options.policies,
      quantity,
      displayUnit,
    );
    if (!nextCommitted.ok) return nextCommitted;
    const result = this.#runtime.replace(tryCreateQuantityFieldState(
      this.#options.policies,
      quantity,
      displayUnit,
      this.#inputControlled
        ? values.inputState as TextEditingState
        : synchronizeControlledFieldInput(
          synchronizeFieldInputSelection(state.inputState, this.#options.input),
          previousCommitted.value.inputState.snapshot.text,
          nextCommitted.value.inputState.snapshot.text,
        ),
    ));
    if (result.ok) { this.refresh(); this.#options.onUpdate?.(); }
    return result;
  }

  public handleEvent(event: QuantityFieldEvent): boolean {
    const result = this.#runtime.handle(event);
    this.#options.input.setAttribute('aria-invalid', String(!result.ok && event === 'commit'));
    if (result.ok) {
      for (const command of result.commands) {
        if (command.type === 'quantity-committed') {
          this.#options.onQuantityChange?.(Object.freeze({
            value: command.value,
            expression: command.expression,
            displayUnit: command.displayUnit,
          }));
        }
      }
      this.refresh();
    }
    this.#options.onUpdate?.();
    return result.ok;
  }

  public refresh(): void {
    const input = this.#options.input;
    input.type = 'text';
    input.inputMode = this.#options.policies.evaluator === undefined ? 'decimal' : 'text';
    setInteractionAttributes(input, this.#options, true, true);
    if (this.#options.label !== undefined) input.setAttribute('aria-label', this.#options.label);
    this.#binding.render();
    const select = this.#options.unitSelect;
    if (select !== undefined) {
      if (this.#options.manageUnitOptions !== false) this.#populateUnits();
      select.value = this.getDisplayUnit();
      select.disabled = this.#options.disabled ?? false;
      const attributes = getQuantityFieldUnitSelectAttributes({
        disabled: select.disabled, ...(this.#options.readOnly === undefined ? {} : { readOnly: this.#options.readOnly }),
        ...(this.#options.label === undefined ? {} : { label: this.#options.label }),
      });
      for (const name in attributes) {
        const value = attributes[name];
        if (value !== undefined) select.setAttribute(name, value);
        else select.removeAttribute(name);
      }
    }
  }

  public disconnect(): void {
    this.#binding.disconnect();
    this.#options.input.removeEventListener('keydown', this.#keydown);
    this.#options.input.removeEventListener('blur', this.#blur);
    this.#options.unitSelect?.removeEventListener('change', this.#unitChange);
  }

  #handleTextInput(input: TextInput): boolean {
    const event = toTextEvent(input);
    return event !== null && this.handleEvent({ type: 'text', event });
  }

  #populateUnits(): void {
    const select = this.#options.unitSelect;
    if (select === undefined) return;
    select.replaceChildren();
    for (const unitID of getQuantityFieldDisplayUnits(this.#options.policies, this.getDisplayUnit())) {
      const unit = this.#options.policies.registry.get(unitID);
      if (unit === null) continue;
      const option = select.ownerDocument.createElement('option');
      option.value = unit.id;
      option.textContent = unit.symbol;
      select.append(option);
    }
  }

}
