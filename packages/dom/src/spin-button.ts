import { createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime';
import { unwrap } from '@sectile/core/result';
import type { Result } from '@sectile/core';
import { tryCreateBoundedRange, type BoundedRangeInput, type QuantizedRange } from '@sectile/core/range';
import type { RevisionSnapshot } from '@sectile/core/revision';
import {
  applySpinButtonEvent,
  tryCreateSpinButtonState,
  type SpinButtonCommand,
  type SpinButtonEvent,
  type SpinButtonPolicies,
  type SpinButtonState,
} from '@sectile/core/spin-button';
import { createSemanticController, type SemanticController } from '@sectile/core/adapter-runtime';
import { cancelDraftOnEscape, settleDraftOnBlur } from './text/draft-settlement.js';

export interface SpinButtonOptions extends BoundedRangeInput {
  readonly input: HTMLInputElement;
  readonly policies?: SpinButtonPolicies;
  readonly value?: string;
  readonly defaultValue?: string;
  readonly draft?: string | null;
  readonly defaultDraft?: string | null;
  readonly disabled?: boolean;
  readonly readOnly?: boolean;
  readonly label?: string;
  readonly onValueChange?: (value: string) => void;
  readonly onDraftChange?: (draft: string | null) => void;
  readonly onUpdate?: () => void;
}

export interface SpinButtonInputAttributesOptions {
  /** Normalized range bounds and the committed value, as decimal strings. */
  readonly min: string; readonly max: string; readonly value: string;
  readonly label?: string; readonly disabled?: boolean; readonly readOnly?: boolean;
}
/** Accessibility attributes the spin button connection projects on its input, for server rendering and hydration. */
export function getSpinButtonInputAttributes(options: SpinButtonInputAttributesOptions): Readonly<Record<string, string | undefined>> {
  return Object.freeze({
    role: 'spinbutton', 'aria-valuemin': options.min, 'aria-valuemax': options.max,
    'aria-valuenow': options.value, 'aria-valuetext': options.value,
    ...(options.label === undefined ? {} : { 'aria-label': options.label }),
    'aria-disabled': String(options.disabled ?? false), 'aria-readonly': String(options.readOnly ?? false),
  });
}

export type SpinButtonValueChangeHandler = NonNullable<SpinButtonOptions['onValueChange']>;
export type SpinButtonDraftChangeHandler = NonNullable<SpinButtonOptions['onDraftChange']>;
export type SpinButtonUpdateHandler = NonNullable<SpinButtonOptions['onUpdate']>;

export interface SpinButtonConnection {
  readonly range: QuantizedRange;
  getSnapshot(): RevisionSnapshot<SpinButtonState>;
  getText(): string;
  getValue(): string;
  syncControlledValues(values: { readonly value?: string; readonly draft?: string | null }): Result<RevisionSnapshot<SpinButtonState>>;
  handleEvent(event: SpinButtonEvent): boolean;
  refresh(): void;
  disconnect(): void;
}

export function createSpinButton(options: SpinButtonOptions): FacadeConnection<SpinButtonConnection> {
  return unwrap(tryCreateSpinButton(options));
}

export function tryCreateSpinButton(options: SpinButtonOptions): Result<FacadeConnection<SpinButtonConnection>> {
  return createFacadeConnection(options, tryCreateSpinButtonConnection);
}

function tryCreateSpinButtonConnection(options: SpinButtonOptions): Result<SpinButtonConnection> {
  const range = tryCreateBoundedRange(options);
  if (!range.ok) return range;
  const valueControlled = options.value !== undefined;
  const draftControlled = options.draft !== undefined;
  const runtime = createSemanticController<SpinButtonState, SpinButtonEvent, SpinButtonCommand, SpinButtonCommand>({
    initial: tryCreateSpinButtonState(range.value, options.value ?? options.defaultValue ?? range.value.lower, options.draft !== undefined ? options.draft : options.defaultDraft ?? null),
    reducer: (state, event) => applySpinButtonEvent(range.value, state, event, options.policies),
    reconcile: (previous, proposed) => tryCreateSpinButtonState(range.value, valueControlled ? previous.value : proposed.value, draftControlled ? previous.draft : proposed.draft),
    notify: [
      (previous, proposed) => {
        if (previous.value !== proposed.value) options.onValueChange?.(proposed.value);
      },
      (previous, proposed) => {
        if (previous.draft !== proposed.draft) options.onDraftChange?.(proposed.draft);
      },
    ],
    toEffect: (command) => command,
    interaction: options,
  });
  return runtime.ok
    ? { ok: true, value: new DOMSpinButton(options, range.value, runtime.value, valueControlled, draftControlled) }
    : runtime;
}

export function toSpinButtonEvent(input: { readonly key: string; readonly altKey?: boolean; readonly ctrlKey?: boolean; readonly metaKey?: boolean }): SpinButtonEvent | null {
  if (input.altKey || input.ctrlKey || input.metaKey) return null;
  if (input.key === 'ArrowUp') return 'increment';
  if (input.key === 'ArrowDown') return 'decrement';
  if (input.key === 'PageUp') return 'page-up';
  if (input.key === 'PageDown') return 'page-down';
  if (input.key === 'Home') return 'home';
  if (input.key === 'End') return 'end';
  if (input.key === 'Enter') return 'commit';
  if (input.key === 'Escape') return 'cancel';
  return null;
}

class DOMSpinButton implements SpinButtonConnection {
  readonly range: QuantizedRange;
  readonly #options: SpinButtonOptions;
  readonly #runtime: SemanticController<SpinButtonState, SpinButtonEvent, SpinButtonCommand>;
  readonly #valueControlled: boolean;
  readonly #draftControlled: boolean;
  #composing = false;
  #ignoreNextCompositionInput = false;
  readonly #input = (event: Event): void => {
    const inputEvent = event as InputEvent;
    if (this.#composing || inputEvent.isComposing) return;
    const ignoreCompositionTail = this.#ignoreNextCompositionInput
      && (inputEvent.inputType === 'insertCompositionText' || inputEvent.inputType === undefined);
    this.#ignoreNextCompositionInput = false;
    if (!ignoreCompositionTail) this.#handleNativeInput();
  };
  readonly #compositionStart = (): void => {
    this.#composing = true;
    this.#ignoreNextCompositionInput = false;
  };
  readonly #compositionEnd = (): void => {
    if (!this.#composing) return;
    this.#composing = false;
    this.#ignoreNextCompositionInput = true;
    this.#handleNativeInput();
  };
  readonly #key = (event: KeyboardEvent): void => {
    if (event.defaultPrevented || this.#composing || event.isComposing) return;
    const semantic = toSpinButtonEvent(event);
    if (semantic === 'cancel') {
      cancelDraftOnEscape(event, !this.#options.disabled && !this.#options.readOnly && this.getSnapshot().state.draft !== null, () => this.handleEvent('cancel'));
    } else if (semantic !== null) { event.preventDefault(); this.handleEvent(semantic); }
  };
  readonly #blur = (): void => {
    if (this.#composing) return;
    settleDraftOnBlur(() => this.handleEvent('commit'), () => this.handleEvent('cancel'));
  };

  public constructor(options: SpinButtonOptions, range: QuantizedRange, runtime: SemanticController<SpinButtonState, SpinButtonEvent, SpinButtonCommand>, valueControlled: boolean, draftControlled: boolean) {
    this.#options = options;
    this.range = range;
    this.#runtime = runtime;
    this.#valueControlled = valueControlled;
    this.#draftControlled = draftControlled;
    options.input.addEventListener('input', this.#input);
    options.input.addEventListener('compositionstart', this.#compositionStart);
    options.input.addEventListener('compositionend', this.#compositionEnd);
    options.input.addEventListener('keydown', this.#key);
    options.input.addEventListener('blur', this.#blur);
    options.input.disabled = options.disabled ?? false;
    options.input.readOnly = options.readOnly ?? false;
    this.refresh();
  }

  public getSnapshot(): RevisionSnapshot<SpinButtonState> { return this.#runtime.getSnapshot(); }
  public getText(): string { const state = this.getSnapshot().state; return state.draft ?? state.value; }
  public getValue(): string { return this.getSnapshot().state.value; }
  public syncControlledValues(values: { readonly value?: string; readonly draft?: string | null }): Result<RevisionSnapshot<SpinButtonState>> {
    if (this.#valueControlled !== (values.value !== undefined) || this.#draftControlled !== (values.draft !== undefined)) return { ok: false, error: { class: 'construction', code: 'controlled-shape-mismatch', message: 'Controlled spin button values must preserve their construction-time shape.' } };
    const state = this.getSnapshot().state;
    const result = this.#runtime.replace(tryCreateSpinButtonState(this.range, this.#valueControlled ? values.value as string : state.value, this.#draftControlled ? values.draft as string | null : state.draft));
    if (result.ok) { this.refresh(); this.#options.onUpdate?.(); }
    return result;
  }
  public handleEvent(event: SpinButtonEvent): boolean {
    const result = this.#runtime.handle(event);
    this.#options.input.setAttribute('aria-invalid', String(!result.ok && event === 'commit'));
    this.refresh();
    if (result.ok) this.#options.onUpdate?.();
    return result.ok;
  }
  public refresh(): void {
    this.#refresh(true);
  }
  #handleNativeInput(): boolean {
    const result = this.#runtime.handle({ type: 'input', text: this.#options.input.value });
    if (!result.ok) {
      this.#refresh(true);
      return false;
    }
    this.#refresh(false);
    this.#options.onUpdate?.();
    return true;
  }
  #refresh(writeText: boolean): void {
    const state = this.getSnapshot().state;
    const options = this.#options;
    const attributes = getSpinButtonInputAttributes({
      min: this.range.lower, max: this.range.upper, value: state.value,
      ...(options.label === undefined ? {} : { label: options.label }),
      ...(options.disabled === undefined ? {} : { disabled: options.disabled }),
      ...(options.readOnly === undefined ? {} : { readOnly: options.readOnly }),
    });
    for (const name in attributes) { const value = attributes[name]; if (value !== undefined) this.#options.input.setAttribute(name, value); }
    const text = this.getText();
    if (writeText && !this.#composing && this.#options.input.value !== text) this.#options.input.value = text;
  }
  public disconnect(): void {
    this.#options.input.removeEventListener('input', this.#input);
    this.#options.input.removeEventListener('compositionstart', this.#compositionStart);
    this.#options.input.removeEventListener('compositionend', this.#compositionEnd);
    this.#options.input.removeEventListener('keydown', this.#key);
    this.#options.input.removeEventListener('blur', this.#blur);
  }
}
