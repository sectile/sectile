import { createFacadeConnection, createSemanticController, type FacadeConnection, type SemanticController } from '@sectile/core/adapter-runtime';
import { unwrap } from '@sectile/core/result';
import type { Result, SectileError } from '@sectile/core';
import {
  tryCreateBoundedRange,
  type BoundedRangeInput,
  type QuantizedRange,
} from '@sectile/core/range';
import {
  applySliderEvent,
  tryCreateSliderState,
  type SliderCommand,
  type SliderEvent,
  type SliderState,
} from '@sectile/core/slider';
import type { RevisionResult, RevisionSnapshot } from '@sectile/core/revision';
import { setInteractionAttributes } from './interaction/interaction.attributes.js';
import { horizontalArrow, type ReadingDirection } from './interaction/keyboard.js';

export interface KeyboardInput {
  readonly key: string;
  readonly altKey?: boolean;
  readonly ctrlKey?: boolean;
  readonly metaKey?: boolean;
}

export interface SliderEffect {
  readonly type: 'set-range-value';
  readonly tick: number;
}

export interface SliderValueChangeDetails {
  readonly value: number;
  readonly previousValue: number;
}

export interface SliderControllerOptions {
  readonly range: QuantizedRange;
  readonly page?: number;
  readonly value?: number;
  readonly defaultValue?: number;
  readonly disabled?: boolean;
  readonly readOnly?: boolean;
  readonly onValueChange?: (change: SliderValueChangeDetails) => void;
}

export type SliderControllerValueChangeHandler = NonNullable<SliderControllerOptions['onValueChange']>;

export interface SliderRangeValueChangeDetails {
  readonly value: string;
  readonly previousValue: string;
}

export type SliderRangeControllerOptions = Omit<SliderControllerOptions, 'range' | 'value' | 'defaultValue' | 'onValueChange'>
  & BoundedRangeInput
  & {
    readonly value?: string;
    readonly defaultValue?: string;
    readonly onValueChange?: (change: SliderRangeValueChangeDetails) => void;
  };

export type SliderRangeControllerValueChangeHandler = NonNullable<SliderRangeControllerOptions['onValueChange']>;

export interface SliderAttributeOptions {
  readonly scope?: string;
  readonly part?: string;
  readonly label?: string;
  readonly role?: 'slider' | 'separator';
  readonly orientation?: 'horizontal' | 'vertical';
  readonly disabled?: boolean;
  readonly readOnly?: boolean;
  readonly formatValue?: (value: string) => string;
}

export type SliderAttributeValueFormatter = NonNullable<SliderAttributeOptions['formatValue']>;

export interface SliderInputOptions {
  readonly name?: string;
  readonly form?: string;
  readonly disabled?: boolean;
}

export interface SliderControlledValues {
  readonly value: number;
}

export interface SliderController {
  readonly range: QuantizedRange;
  getSnapshot(): RevisionSnapshot<SliderState>;
  syncControlledValues(values: SliderControlledValues): Result<RevisionSnapshot<SliderState>>;
  handleKeyboardInput(
    input: KeyboardInput,
    expectedRevision?: number,
  ): RevisionResult<SliderState, SliderEffect>;
  handleEvent(
    event: SliderEvent,
    expectedRevision?: number,
  ): RevisionResult<SliderState, SliderEffect>;
}

export interface SliderTransitionDetails {
  readonly event: SliderEvent;
  readonly result: RevisionResult<SliderState, SliderEffect>;
}

export interface SliderConnectionOptions {
  readonly controller: SliderController;
  readonly root: HTMLElement;
  readonly track?: HTMLElement;
  readonly scope?: string;
  readonly part?: string;
  readonly label?: string;
  readonly role?: 'slider' | 'separator';
  readonly orientation?: 'horizontal' | 'vertical';
  readonly direction?: ReadingDirection;
  readonly disabled?: boolean;
  readonly readOnly?: boolean;
  readonly formatValue?: (value: string) => string;
  readonly onTransition?: (details: SliderTransitionDetails) => void;
  readonly onUpdate?: () => void;
}

export type SliderConnectionValueFormatter = NonNullable<SliderConnectionOptions['formatValue']>;
export type SliderConnectionTransitionHandler = NonNullable<SliderConnectionOptions['onTransition']>;
export type SliderConnectionUpdateHandler = NonNullable<SliderConnectionOptions['onUpdate']>;

export interface SliderConnection {
  readonly range: QuantizedRange;
  getSnapshot(): RevisionSnapshot<SliderState>;
  getValue(): string;
  syncControlledValues(values: SliderControlledValues): Result<RevisionSnapshot<SliderState>>;
  refreshAttributes(): void;
  handleEvent(event: SliderEvent): boolean;
  handleKeyboardEvent(event: KeyboardEvent): boolean;
  disconnect(): void;
}

export type SliderOptions = Omit<SliderControllerOptions, 'range'>
  & Omit<SliderConnectionOptions, 'controller'>
  & BoundedRangeInput;

export function createSliderController(
  options: SliderControllerOptions,
): Result<SliderController> {
  const initial = tryCreateSliderState(options.range, options.value ?? options.defaultValue ?? 0);
  if (!initial.ok) return initial;
  const controlled = options.value !== undefined;
  const page = options.page ?? 2;
  const runtime = createSemanticController<SliderState, SliderEvent, SliderCommand, SliderEffect>({
    initial,
    reducer: (state, event) => applySliderEvent(options.range, state, event, page),
    reconcile: (previous, proposed) => tryCreateSliderState(options.range, controlled ? previous.tick : proposed.tick),
    notify: (previous, proposed) => {
      if (previous.tick !== proposed.tick) {
        options.onValueChange?.(Object.freeze({ value: proposed.tick, previousValue: previous.tick }));
      }
    },
    toEffect: toSliderEffect,
    interaction: options,
    interactionIntent: () => 'mutate',
  });
  return runtime.ok ? { ok: true, value: new DOMSliderController(options, runtime.value) } : runtime;
}

export function createSliderControllerFromRange(options: SliderRangeControllerOptions): Result<SliderController> {
  const range = tryCreateBoundedRange(options);
  if (!range.ok) return range;
  const current = options.value ?? options.defaultValue ?? range.value.lower;
  const tick = range.value.tickOf(current);
  if (tick === null) return { ok: false, error: {
    class: 'construction',
    code: 'slider-value-off-range',
    message: 'Slider value must be an exact value in the configured range.',
    details: { value: current },
  } };
  return createSliderController({
    range: range.value,
    ...(options.page === undefined ? {} : { page: options.page }),
    ...(options.value === undefined ? { defaultValue: tick } : { value: tick }),
    ...(options.disabled === undefined ? {} : { disabled: options.disabled }),
    ...(options.readOnly === undefined ? {} : { readOnly: options.readOnly }),
    onValueChange: ({ value, previousValue }) => options.onValueChange?.({
      value: range.value.valueAt(value) as string,
      previousValue: range.value.valueAt(previousValue) as string,
    }),
  });
}

export function getSliderAttributes(
  controller: SliderController,
  options: SliderAttributeOptions = {},
): Readonly<Record<string, string | number | undefined>> {
  const value = controller.range.valueAt(controller.getSnapshot().state.tick) as string;
  return Object.freeze({
    role: options.role ?? 'slider',
    tabindex: options.disabled === true ? -1 : 0,
    'aria-valuemin': controller.range.lower,
    'aria-valuemax': controller.range.upper,
    'aria-valuenow': value,
    'aria-valuetext': options.formatValue?.(value) ?? value,
    'aria-orientation': options.orientation ?? 'horizontal',
    ...(options.label === undefined ? {} : { 'aria-label': options.label }),
    'aria-disabled': options.disabled === true ? 'true' : undefined,
    'aria-readonly': options.readOnly === true ? 'true' : undefined,
    'data-scope': options.scope ?? 'slider',
    'data-part': options.part ?? 'thumb',
    'data-disabled': options.disabled === true ? '' : undefined,
    'data-readonly': options.readOnly === true ? '' : undefined,
  });
}

export function getSliderInputAttributes(
  controller: SliderController,
  options: SliderInputOptions = {},
): Readonly<Record<string, string | number | boolean | undefined>> {
  const value = controller.range.valueAt(controller.getSnapshot().state.tick) as string;
  return Object.freeze({
    type: 'range',
    name: options.name,
    form: options.form,
    min: controller.range.lower,
    max: controller.range.upper,
    step: controller.range.step,
    value,
    disabled: options.disabled ?? false,
    tabindex: -1,
    'aria-hidden': 'true',
  });
}

export function createSlider(options: SliderOptions): FacadeConnection<SliderConnection> {
  return unwrap(tryCreateSlider(options));
}

export function tryCreateSlider(options: SliderOptions): Result<FacadeConnection<SliderConnection>> {
  return createFacadeConnection(options, tryCreateSliderConnection);
}

function tryCreateSliderConnection(options: SliderOptions): Result<SliderConnection> {
  const range = tryCreateBoundedRange(options);
  if (!range.ok) return range;
  const controller = createSliderController({ ...options, range: range.value });
  if (!controller.ok) return controller;
  return { ok: true, value: connectSlider({ ...options, controller: controller.value }) };
}

export function connectSlider(options: SliderConnectionOptions): SliderConnection {
  return new DOMSliderConnection(options);
}

export function toSliderEvent(input: KeyboardInput): SliderEvent | null {
  if (input.altKey === true || input.ctrlKey === true || input.metaKey === true) return null;
  if (input.key === 'ArrowRight' || input.key === 'ArrowUp') return 'increment';
  if (input.key === 'ArrowLeft' || input.key === 'ArrowDown') return 'decrement';
  if (input.key === 'PageUp') return 'page-up';
  if (input.key === 'PageDown') return 'page-down';
  if (input.key === 'Home') return 'home';
  if (input.key === 'End') return 'end';
  return null;
}

export function toSliderEffect(command: SliderCommand): SliderEffect {
  return Object.freeze({ type: 'set-range-value', tick: command.tick });
}

class DOMSliderConnection implements SliderConnection {
  public readonly range: QuantizedRange;
  readonly #controller: SliderController;
  readonly #root: HTMLElement;
  readonly #track: HTMLElement;
  readonly #pointerTarget: HTMLElement;
  readonly #scope: string;
  readonly #part: string;
  readonly #label: string | undefined;
  readonly #role: 'slider' | 'separator';
  readonly #orientation: 'horizontal' | 'vertical';
  readonly #direction: ReadingDirection;
  readonly #formatValue: (value: string) => string;
  readonly #disabled: boolean;
  readonly #readOnly: boolean;
  readonly #onTransition: ((details: SliderTransitionDetails) => void) | undefined;
  readonly #onUpdate: (() => void) | undefined;
  readonly #handleKeydown: (event: KeyboardEvent) => void;
  readonly #handlePointer: (event: PointerEvent) => void;
  readonly #handlePointerUp: (event: PointerEvent) => void;
  #pointerId: number | null = null;

  public constructor(options: SliderConnectionOptions) {
    this.#controller = options.controller;
    this.range = options.controller.range;
    this.#root = options.root;
    this.#track = options.track ?? options.root;
    this.#scope = options.scope ?? 'slider';
    this.#part = options.part ?? 'thumb';
    this.#label = options.label;
    this.#role = options.role ?? 'slider';
    this.#pointerTarget = this.#role === 'separator' ? options.root : this.#track;
    this.#orientation = options.orientation ?? 'horizontal';
    this.#direction = this.#role === 'slider' && this.#orientation === 'horizontal' ? options.direction ?? 'ltr' : 'ltr';
    this.#formatValue = options.formatValue ?? ((value) => value);
    this.#disabled = options.disabled ?? false;
    this.#readOnly = options.readOnly ?? false;
    this.#onTransition = options.onTransition;
    this.#onUpdate = options.onUpdate;
    this.#handleKeydown = (event): void => {
      if (this.handleKeyboardEvent(event)) event.preventDefault();
    };
    this.#handlePointer = (event): void => {
      if (event.type === 'pointerdown') {
        if (event.defaultPrevented || event.button !== 0 || event.isPrimary === false || this.#disabled || this.#readOnly || this.#pointerId !== null) return;
      } else if (event.pointerId !== this.#pointerId) {
        return;
      }
      const rect = this.#track.getBoundingClientRect();
      const extent = this.#orientation === 'horizontal' ? rect.width : rect.height;
      if (extent <= 0) return;
      const rawRatio = this.#orientation === 'horizontal'
        ? (this.#direction === 'rtl' ? rect.right - event.clientX : event.clientX - rect.left) / rect.width
        : this.#role === 'separator'
          ? (event.clientY - rect.top) / rect.height
          : (rect.bottom - event.clientY) / rect.height;
      const ratio = Math.min(1, Math.max(0, rawRatio));
      const tick = Math.round(ratio * this.range.count);
      const semanticEvent: SliderEvent = { type: 'set-tick', tick };
      if (event.type === 'pointerdown') {
        this.#pointerTarget.setPointerCapture?.(event.pointerId);
        this.#pointerId = event.pointerId;
        this.#root.focus({ preventScroll: true });
        if (this.#pointerId !== event.pointerId) return;
      }
      if (this.handleEvent(semanticEvent)) event.preventDefault();
    };
    this.#handlePointerUp = (event): void => {
      if (event.pointerId === this.#pointerId) this.#endDrag();
    };
    this.#root.addEventListener('keydown', this.#handleKeydown);
    this.#pointerTarget.addEventListener('pointerdown', this.#handlePointer);
    this.#pointerTarget.addEventListener('pointermove', this.#handlePointer);
    this.#pointerTarget.addEventListener('pointerup', this.#handlePointerUp);
    this.#pointerTarget.addEventListener('pointercancel', this.#handlePointerUp);
    this.#pointerTarget.addEventListener('lostpointercapture', this.#handlePointerUp);
    setInteractionAttributes(this.#root, options, false, this.#role === 'slider');
    this.refreshAttributes();
  }

  public getSnapshot(): RevisionSnapshot<SliderState> {
    return this.#controller.getSnapshot();
  }

  public getValue(): string {
    return this.range.valueAt(this.#controller.getSnapshot().state.tick) as string;
  }

  public syncControlledValues(
    values: SliderControlledValues,
  ): Result<RevisionSnapshot<SliderState>> {
    const result = this.#controller.syncControlledValues(values);
    if (result.ok) {
      this.refreshAttributes();
      this.#onUpdate?.();
    }
    return result;
  }

  public refreshAttributes(): void {
    applyAttributes(this.#root, getSliderAttributes(this.#controller, {
      scope: this.#scope,
      part: this.#part,
      role: this.#role,
      orientation: this.#orientation,
      ...(this.#label === undefined ? {} : { label: this.#label }),
      formatValue: this.#formatValue,
      disabled: this.#disabled,
      readOnly: this.#readOnly,
    }));
  }

  public handleKeyboardEvent(event: KeyboardEvent): boolean {
    const input: KeyboardInput = {
      key: event.key,
      altKey: event.altKey,
      ctrlKey: event.ctrlKey,
      metaKey: event.metaKey,
    };
    const arrow = this.#direction === 'rtl' ? horizontalArrow(input.key, this.#direction) : null;
    if (arrow !== null && !input.altKey && !input.ctrlKey && !input.metaKey) {
      return this.handleEvent(arrow === 'next' ? 'increment' : 'decrement');
    }
    const semanticEvent = this.#role === 'separator' && this.#orientation === 'vertical'
      ? toVerticalSplitterEvent(input)
      : toSliderEvent(input);
    if (semanticEvent === null) return false;
    return this.handleEvent(semanticEvent);
  }

  public handleEvent(event: SliderEvent): boolean {
    const result = this.#controller.handleEvent(event);
    if (result.ok) this.refreshAttributes();
    this.#onTransition?.(Object.freeze({ event, result }));
    if (result.ok) this.#onUpdate?.();
    return result.ok;
  }

  public disconnect(): void {
    this.#root.removeEventListener('keydown', this.#handleKeydown);
    this.#pointerTarget.removeEventListener('pointerdown', this.#handlePointer);
    this.#pointerTarget.removeEventListener('pointermove', this.#handlePointer);
    this.#pointerTarget.removeEventListener('pointerup', this.#handlePointerUp);
    this.#pointerTarget.removeEventListener('pointercancel', this.#handlePointerUp);
    this.#pointerTarget.removeEventListener('lostpointercapture', this.#handlePointerUp);
    this.#endDrag();
  }

  #endDrag(): void {
    const id = this.#pointerId;
    this.#pointerId = null;
    if (id !== null && this.#pointerTarget.hasPointerCapture?.(id)) this.#pointerTarget.releasePointerCapture?.(id);
  }
}

function applyAttributes(element: HTMLElement, attributes: Readonly<Record<string, string | number | undefined>>): void {
  for (const [name, value] of Object.entries(attributes)) {
    if (name === 'tabindex') { element.tabIndex = Number(value ?? -1); continue; }
    if (value === undefined) element.removeAttribute(name);
    else element.setAttribute(name, String(value));
  }
}

function toVerticalSplitterEvent(input: KeyboardInput): SliderEvent | null {
  if (input.altKey === true || input.ctrlKey === true || input.metaKey === true) return null;
  if (input.key === 'ArrowUp') return 'decrement';
  if (input.key === 'ArrowDown') return 'increment';
  return toSliderEvent(input);
}

class DOMSliderController implements SliderController {
  public readonly range: QuantizedRange;
  readonly #range: QuantizedRange;
  readonly #controlled: boolean;
  readonly #runtime: SemanticController<SliderState, SliderEvent, SliderEffect>;

  public constructor(
    options: SliderControllerOptions,
    runtime: SemanticController<SliderState, SliderEvent, SliderEffect>,
  ) {
    this.range = options.range;
    this.#range = options.range;
    this.#controlled = options.value !== undefined;
    this.#runtime = runtime;
  }

  public getSnapshot(): RevisionSnapshot<SliderState> {
    return this.#runtime.getSnapshot();
  }

  public syncControlledValues(
    values: SliderControlledValues,
  ): Result<RevisionSnapshot<SliderState>> {
    const error = controlledInputError(this.#controlled, values);
    if (error !== null) return { ok: false, error };
    return this.#runtime.replace(tryCreateSliderState(this.#range, values.value));
  }

  public handleKeyboardInput(
    input: KeyboardInput,
    expectedRevision = this.#runtime.getSnapshot().revision,
  ): RevisionResult<SliderState, SliderEffect> {
    const event = toSliderEvent(input);
    if (event === null) {
      return this.#runtime.reject('unsupported-dom-key', 'DOM keyboard input does not map to a slider semantic event.', { key: input.key });
    }
    return this.handleEvent(event, expectedRevision);
  }

  public handleEvent(
    event: SliderEvent,
    expectedRevision = this.#runtime.getSnapshot().revision,
  ): RevisionResult<SliderState, SliderEffect> {
    return this.#runtime.handle(event, expectedRevision);
  }
}

function controlledInputError(
  controlled: boolean,
  values: SliderControlledValues,
): SectileError | null {
  if (controlled) return null;
  return {
    class: 'construction',
    code: 'uncontrolled-value-update',
    message: 'Uncontrolled slider value cannot be synchronized externally.',
    details: { value: values.value },
  };
}
