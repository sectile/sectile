import { createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime';
import { unwrap } from '@sectile/core/result';
import type { Result, StableID } from '@sectile/core';
import { tryCreateSequence, type Sequence } from '@sectile/core/sequence';
import {
  applyCarouselEvent,
  tryCreateCarouselState,
  getCarouselPosition,
  isCarouselRotationPaused,
  type CarouselCommand,
  type CarouselEvent,
  type CarouselPolicies,
  type CarouselPosition,
  type CarouselState,
} from '@sectile/core/carousel';
import type { RevisionSnapshot } from '@sectile/core/revision';
import { createSemanticController, type SemanticController } from '@sectile/core/adapter-runtime';
import { projectAccessibleLabel, setInteractionAttributes } from './interaction/interaction.attributes.js';
import { horizontalArrow, type ReadingDirection } from './interaction/keyboard.js';
import { eventOrigin, protectsNativeInteraction } from './interaction/gesture.js';

export type { CarouselPolicies, CarouselPosition } from '@sectile/core/carousel';

export type CarouselScheduleHandler = () => void;

export interface CarouselScheduler {
  schedule(callback: CarouselScheduleHandler, delayMs: number): unknown;
  cancel(token: unknown): void;
}

export interface CarouselAutoplayOptions {
  readonly delayMs?: number;
  readonly pauseOnHover?: boolean;
  readonly pauseOnFocus?: boolean;
  readonly stopOnInteraction?: boolean;
  readonly scheduler?: CarouselScheduler;
}

export interface CarouselOptions<ID extends StableID = StableID> {
  readonly root: HTMLElement;
  readonly slides: readonly ID[];
  readonly value?: ID | null;
  readonly defaultValue?: ID | null;
  readonly paused?: boolean;
  readonly defaultPaused?: boolean;
  readonly disabled?: boolean;
  readonly policies?: CarouselPolicies;
  readonly orientation?: 'horizontal' | 'vertical';
  readonly direction?: ReadingDirection;
  readonly autoplay?: boolean | CarouselAutoplayOptions;
  readonly label?: string;
  readonly manageVisibility?: boolean;
  readonly previousButton?: HTMLElement;
  readonly nextButton?: HTMLElement;
  readonly pauseButton?: HTMLElement;
  readonly indicatorGroup?: HTMLElement;
  readonly indicatorGroupLabel?: string;
  readonly getPauseLabel?: (paused: boolean) => string;
  readonly getSlideLabel?: (id: ID, index: number, count: number) => string;
  readonly getIndicatorLabel?: (id: ID, index: number, count: number) => string;
  readonly onValueChange?: (value: ID | null) => void;
  readonly onPausedChange?: (paused: boolean) => void;
  readonly onAnnounce?: (id: ID) => void;
  readonly onUpdate?: () => void;
}

export type CarouselSlideLabelResolver<ID extends StableID = StableID> = NonNullable<CarouselOptions<ID>['getSlideLabel']>;
export type CarouselIndicatorLabelResolver<ID extends StableID = StableID> = NonNullable<CarouselOptions<ID>['getIndicatorLabel']>;
export function getCarouselIndicatorLabel<ID extends StableID>(id: ID, index: number, count: number, resolve?: CarouselIndicatorLabelResolver<ID>): string {
  return resolve?.(id, index, count) ?? `Go to slide ${index + 1}`;
}
export function getCarouselControlLabel(
  control: 'previous' | 'next' | 'pause', paused: boolean, resolvePause?: CarouselOptions['getPauseLabel'],
): string {
  if (control === 'previous') return 'Previous slide';
  if (control === 'next') return 'Next slide';
  return resolvePause?.(paused) ?? (paused ? 'Resume automatic rotation' : 'Pause automatic rotation');
}
type CarouselAttributeRecord = Readonly<Record<string, string | number | undefined>>;

export interface CarouselRootAttributesOptions {
  readonly label?: string;
  readonly direction?: ReadingDirection;
  readonly disabled?: boolean;
}
export interface CarouselSlideAttributesOptions {
  /** The carousel root's id, which scopes generated slide ids. */
  readonly rootID: string;
  readonly index: number;
  readonly count: number;
  /** A resolved custom slide name; the default names the position. */
  readonly label?: string;
}
export interface CarouselIndicatorGroupAttributesOptions {
  readonly label?: string;
  readonly orientation?: 'horizontal' | 'vertical';
}
export interface CarouselIndicatorAttributesOptions {
  readonly rootID: string;
  readonly index: number;
  readonly selected: boolean;
}
export interface CarouselControlAttributesOptions {
  readonly control: 'previous' | 'next';
  /** The current slide index, or null without a current slide. */
  readonly index: number | null;
  readonly count: number;
  readonly wrap?: boolean;
  readonly disabled?: boolean;
}
export interface CarouselPauseAttributesOptions {
  readonly paused: boolean;
  readonly disabled?: boolean;
}

/** Accessibility attributes the carousel connection projects on its root, for server rendering and hydration. */
export function getCarouselRootAttributes(options: CarouselRootAttributesOptions = {}): CarouselAttributeRecord {
  return Object.freeze({
    role: 'region', 'aria-roledescription': 'carousel', dir: options.direction ?? 'ltr',
    ...(options.label === undefined ? {} : { 'aria-label': options.label }),
    'aria-disabled': options.disabled === true ? 'true' : undefined,
  });
}
/** Accessibility attributes the carousel connection projects on one slide, for server rendering and hydration. */
export function getCarouselSlideAttributes(options: CarouselSlideAttributesOptions): CarouselAttributeRecord {
  return Object.freeze({
    id: carouselSlideID(options.rootID, options.index),
    role: 'group', 'aria-roledescription': 'slide',
    'aria-label': options.label ?? `${options.index + 1} of ${options.count}`,
  });
}
/** Accessibility attributes the carousel connection projects on its indicator group. */
export function getCarouselIndicatorGroupAttributes(options: CarouselIndicatorGroupAttributesOptions = {}): CarouselAttributeRecord {
  return Object.freeze({
    role: 'tablist', 'aria-label': options.label ?? 'Choose slide', 'aria-orientation': options.orientation ?? 'horizontal',
  });
}
/** Accessibility attributes the carousel connection projects on one indicator; only the selected indicator is a Tab stop. */
export function getCarouselIndicatorAttributes(options: CarouselIndicatorAttributesOptions): CarouselAttributeRecord {
  return Object.freeze({
    role: 'tab', 'aria-controls': carouselSlideID(options.rootID, options.index),
    'aria-selected': String(options.selected), tabindex: options.selected ? 0 : -1,
  });
}
/** Availability the carousel connection projects on its previous or next control. */
export function getCarouselControlAttributes(options: CarouselControlAttributesOptions): CarouselAttributeRecord {
  const bounded = options.wrap === false;
  const boundary = options.control === 'previous' ? options.index === 0 : options.index === options.count - 1;
  const unavailable = options.disabled === true || options.count < 2 || (bounded && boundary);
  return Object.freeze({ 'aria-disabled': String(unavailable) });
}
/** Accessibility attributes the carousel connection projects on its pause control. */
export function getCarouselPauseAttributes(options: CarouselPauseAttributesOptions): CarouselAttributeRecord {
  return Object.freeze({
    'aria-pressed': String(options.paused), 'aria-disabled': options.disabled === true ? 'true' : undefined,
  });
}
function carouselSlideID(rootID: string, index: number): string { return `${rootID}-slide-${index + 1}`; }

export type CarouselValueChangeHandler<ID extends StableID = StableID> = NonNullable<CarouselOptions<ID>['onValueChange']>;
export type CarouselPausedChangeHandler<ID extends StableID = StableID> = NonNullable<CarouselOptions<ID>['onPausedChange']>;
export type CarouselAnnounceHandler<ID extends StableID = StableID> = NonNullable<CarouselOptions<ID>['onAnnounce']>;
export type CarouselUpdateHandler<ID extends StableID = StableID> = NonNullable<CarouselOptions<ID>['onUpdate']>;

export interface CarouselControlledValues<ID extends StableID = StableID> {
  readonly value?: ID | null;
  readonly paused?: boolean;
}

export interface CarouselConnection<ID extends StableID = StableID> {
  getSnapshot(): RevisionSnapshot<CarouselState<ID>>;
  getPosition(): CarouselPosition;
  syncControlledValues(values: CarouselControlledValues<ID>): Result<RevisionSnapshot<CarouselState<ID>>>;
  setSlideAttributes(element: HTMLElement, id: ID): void;
  setIndicatorAttributes(element: HTMLElement, id: ID): void;
  handleEvent(event: CarouselEvent<ID>): boolean;
  disconnect(): void;
}

interface NormalizedAutoplay {
  readonly delayMs: number;
  readonly pauseOnHover: boolean;
  readonly pauseOnFocus: boolean;
  readonly stopOnInteraction: boolean;
  readonly scheduler: CarouselScheduler;
}

export function createCarousel<ID extends StableID>(options: CarouselOptions<ID>): FacadeConnection<CarouselConnection<ID>> {
  return unwrap(tryCreateCarousel(options));
}

export function tryCreateCarousel<ID extends StableID>(options: CarouselOptions<ID>): Result<FacadeConnection<CarouselConnection<ID>>> {
  return createFacadeConnection(options, tryCreateCarouselConnection);
}

function tryCreateCarouselConnection<ID extends StableID>(options: CarouselOptions<ID>): Result<CarouselConnection<ID>> {
  const slides = tryCreateSequence(options.slides);
  if (!slides.ok) return slides;
  const autoplay = normalizeAutoplay(options);
  if (!autoplay.ok) return autoplay;

  const valueControlled = options.value !== undefined;
  const pausedControlled = options.paused !== undefined;
  const runtime = createSemanticController<CarouselState<ID>, CarouselEvent<ID>, CarouselCommand<ID>, CarouselCommand<ID>>({
    initial: tryCreateCarouselState(
      slides.value,
      options.value !== undefined ? options.value : options.defaultValue ?? options.slides[0] ?? null,
      options.paused ?? options.defaultPaused ?? false,
    ),
    reducer: (state, event) => applyCarouselEvent(slides.value, state, event, options.policies),
    reconcile: (previous, proposed) => tryCreateCarouselState(
      slides.value,
      valueControlled ? previous.cursor.current : proposed.cursor.current,
      pausedControlled ? previous.paused : proposed.paused,
      proposed.pauseReasons,
    ),
    notify: [
      (previous, proposed) => {
        if (previous.cursor.current !== proposed.cursor.current) options.onValueChange?.(proposed.cursor.current);
      },
      (previous, proposed) => {
        if (previous.paused !== proposed.paused) options.onPausedChange?.(proposed.paused);
      },
    ],
    toEffect: (command) => command,
    interaction: options,
  });
  return runtime.ok
    ? { ok: true, value: new DOMCarousel(options, slides.value, runtime.value, autoplay.value, valueControlled, pausedControlled) }
    : runtime;
}

class DOMCarousel<ID extends StableID> implements CarouselConnection<ID> {
  readonly #options: CarouselOptions<ID>;
  readonly #slides: Sequence<ID>;
  readonly #runtime: SemanticController<CarouselState<ID>, CarouselEvent<ID>, CarouselCommand<ID>>;
  readonly #autoplay: NormalizedAutoplay | null;
  readonly #valueControlled: boolean;
  readonly #pausedControlled: boolean;
  readonly #slideElements = new Map<ID, HTMLElement>();
  readonly #indicatorElements = new Map<ID, { readonly element: HTMLElement; readonly listener: () => void }>();
  readonly #baseID: string;
  readonly #keydown: (event: KeyboardEvent) => void;
  readonly #previous: () => void;
  readonly #next: () => void;
  readonly #pause: () => void;
  readonly #mouseenter: () => void;
  readonly #mouseleave: () => void;
  readonly #focusin: () => void;
  readonly #focusout: (event: FocusEvent) => void;
  #timer: unknown = noCarouselTimer;
  #active = true;

  public constructor(
    options: CarouselOptions<ID>,
    slides: Sequence<ID>,
    runtime: SemanticController<CarouselState<ID>, CarouselEvent<ID>, CarouselCommand<ID>>,
    autoplay: NormalizedAutoplay | null,
    valueControlled: boolean,
    pausedControlled: boolean,
  ) {
    this.#options = options;
    this.#slides = slides;
    this.#runtime = runtime;
    this.#autoplay = autoplay;
    this.#valueControlled = valueControlled;
    this.#pausedControlled = pausedControlled;
    this.#baseID = options.root.id || `sectile-carousel-${nextCarouselID++}`;
    if (!options.root.id) options.root.id = this.#baseID;

    this.#keydown = (event) => {
      if (event.defaultPrevented || event.isComposing || event.altKey || event.ctrlKey || event.metaKey) return;
      const origin = typeof event.composedPath === 'function' ? eventOrigin(event) : undefined;
      if (origin !== undefined && origin !== options.root && protectsNativeInteraction(origin, options.root)) return;
      if (event.key === ' ' && event.target !== options.root) return;
      const vertical = options.orientation === 'vertical';
      const horizontal = vertical ? null : horizontalArrow(event.key, options.direction);
      const verticalNext = vertical && event.key === 'ArrowDown';
      const verticalPrevious = vertical && event.key === 'ArrowUp';
      const semantic = verticalNext || horizontal === 'next' ? 'next'
        : verticalPrevious || horizontal === 'previous' ? 'previous'
          : event.key === 'Home' ? 'first'
            : event.key === 'End' ? 'last'
              : event.key === ' ' ? 'toggle-pause'
                : null;
      if (semantic !== null) {
        this.#handleInteraction(semantic);
        event.preventDefault();
      }
    };
    this.#previous = () => { this.#handleInteraction('previous'); };
    this.#next = () => { this.#handleInteraction('next'); };
    this.#pause = () => {
      this.handleEvent('toggle-pause');
      const state = this.getSnapshot().state;
      if (!state.paused && state.pauseReasons.includes('focus')) this.handleEvent({ type: 'resume-for', reason: 'focus' });
    };
    this.#mouseenter = () => { if (this.#autoplay?.pauseOnHover) this.handleEvent({ type: 'pause-for', reason: 'hover' }); };
    this.#mouseleave = () => { if (this.#autoplay?.pauseOnHover) this.handleEvent({ type: 'resume-for', reason: 'hover' }); };
    this.#focusin = () => { if (this.#autoplay?.pauseOnFocus) this.handleEvent({ type: 'pause-for', reason: 'focus' }); };
    this.#focusout = (event) => {
      if (this.#autoplay?.pauseOnFocus && !options.root.contains(event.relatedTarget as Node | null)) {
        this.handleEvent({ type: 'resume-for', reason: 'focus' });
      }
    };

    options.root.addEventListener('keydown', this.#keydown);
    setInteractionAttributes(options.root, options);
    if (options.previousButton !== undefined) setInteractionAttributes(options.previousButton, options, true);
    if (options.nextButton !== undefined) setInteractionAttributes(options.nextButton, options, true);
    if (options.pauseButton !== undefined) setInteractionAttributes(options.pauseButton, options, true);
    options.previousButton?.addEventListener('click', this.#previous);
    options.nextButton?.addEventListener('click', this.#next);
    options.pauseButton?.addEventListener('click', this.#pause);
    if (autoplay?.pauseOnHover) {
      options.root.addEventListener('mouseenter', this.#mouseenter);
      options.root.addEventListener('mouseleave', this.#mouseleave);
    }
    if (autoplay?.pauseOnFocus) {
      options.root.addEventListener('focusin', this.#focusin);
      options.root.addEventListener('focusout', this.#focusout);
    }

    const rootAttributes = getCarouselRootAttributes({
      ...(options.label === undefined ? {} : { label: options.label }),
      ...(options.direction === undefined ? {} : { direction: options.direction }),
    });
    for (const name of ['role', 'aria-roledescription', 'dir', 'aria-label'] as const) {
      const value = rootAttributes[name]; if (value !== undefined) options.root.setAttribute(name, String(value));
    }
    if (options.indicatorGroup !== undefined) {
      const groupAttributes = getCarouselIndicatorGroupAttributes({
        ...(options.indicatorGroupLabel === undefined ? {} : { label: options.indicatorGroupLabel }),
        ...(options.orientation === undefined ? {} : { orientation: options.orientation }),
      });
      for (const [name, value] of Object.entries(groupAttributes)) options.indicatorGroup.setAttribute(name, String(value));
    }
    this.#refresh();
    this.#resetTimer();
  }

  public getSnapshot(): RevisionSnapshot<CarouselState<ID>> { return this.#runtime.getSnapshot(); }
  public getPosition(): CarouselPosition { return getCarouselPosition(this.#slides, this.getSnapshot().state); }

  public syncControlledValues(values: CarouselControlledValues<ID>): Result<RevisionSnapshot<CarouselState<ID>>> {
    if (this.#valueControlled !== (values.value !== undefined) || this.#pausedControlled !== (values.paused !== undefined)) {
      return { ok: false, error: { class: 'construction', code: 'controlled-shape-mismatch', message: 'Controlled carousel values must preserve their construction-time shape.' } };
    }
    const state = this.getSnapshot().state;
    const result = this.#runtime.replace(tryCreateCarouselState(
      this.#slides,
      this.#valueControlled ? values.value as ID | null : state.cursor.current,
      this.#pausedControlled ? values.paused as boolean : state.paused,
      state.pauseReasons,
    ));
    if (result.ok) {
      this.#refresh();
      this.#resetTimer();
      this.#options.onUpdate?.();
    }
    return result;
  }

  public setSlideAttributes(element: HTMLElement, id: ID): void {
    if (!this.#slides.contains(id)) return;
    this.#slideElements.set(id, element);
    this.#refresh();
  }

  public setIndicatorAttributes(element: HTMLElement, id: ID): void {
    if (!this.#slides.contains(id)) return;
    const previous = this.#indicatorElements.get(id);
    if (previous?.element === element) { this.#refresh(); return; }
    if (previous !== undefined) {
      previous.element.removeEventListener('click', previous.listener);
      projectAccessibleLabel(previous.element, carouselLabels, () => undefined);
    }
    const listener = (): void => { this.#handleInteraction({ type: 'focus', id }); };
    this.#indicatorElements.set(id, { element, listener });
    element.addEventListener('click', listener);
    this.#refresh();
  }

  public handleEvent(event: CarouselEvent<ID>): boolean {
    const before = this.getSnapshot().state.cursor.current;
    const result = this.#runtime.handle(event);
    if (result.ok) {
      for (const command of result.commands) this.#options.onAnnounce?.(command.id);
      this.#refresh();
      this.#resetTimer();
      if (this.#autoplay !== null && this.#options.policies?.wrap === false && event === 'next' && before === this.getSnapshot().state.cursor.current) this.#clearTimer();
    }
    this.#options.onUpdate?.();
    return result.ok;
  }

  public disconnect(): void {
    this.#active = false;
    this.#clearTimer();
    this.#options.root.removeEventListener('keydown', this.#keydown);
    this.#options.previousButton?.removeEventListener('click', this.#previous);
    this.#options.nextButton?.removeEventListener('click', this.#next);
    this.#options.pauseButton?.removeEventListener('click', this.#pause);
    this.#options.root.removeEventListener('mouseenter', this.#mouseenter);
    this.#options.root.removeEventListener('mouseleave', this.#mouseleave);
    this.#options.root.removeEventListener('focusin', this.#focusin);
    this.#options.root.removeEventListener('focusout', this.#focusout);
    for (const { element, listener } of this.#indicatorElements.values()) {
      element.removeEventListener('click', listener);
      projectAccessibleLabel(element, carouselLabels, () => undefined);
    }
    this.#slideElements.clear();
    this.#indicatorElements.clear();
  }

  #handleInteraction(event: CarouselEvent<ID>): void {
    this.handleEvent(event);
    if (this.#autoplay?.stopOnInteraction && isMovementEvent(event)) this.handleEvent('pause');
  }

  #refresh(): void {
    const state = this.getSnapshot().state;
    const position = this.getPosition();
    const rootID = this.#baseID, count = this.#slides.size;
    for (const [id, element] of this.#slideElements) {
      const index = this.#slides.indexOf(id);
      if (index === null) continue;
      const label = this.#options.getSlideLabel?.(id, index, count);
      const attributes = getCarouselSlideAttributes({ rootID, index, count, ...(label === undefined ? {} : { label }) });
      element.id = String(attributes['id']);
      for (const name of ['role', 'aria-roledescription', 'aria-label'] as const) element.setAttribute(name, String(attributes[name]));
      if (this.#options.manageVisibility !== false) element.hidden = id !== state.cursor.current;
    }
    for (const [id, binding] of this.#indicatorElements) {
      const index = this.#slides.indexOf(id);
      if (index === null) continue;
      const attributes = getCarouselIndicatorAttributes({ rootID, index, selected: id === state.cursor.current });
      for (const name of ['role', 'aria-controls', 'aria-selected'] as const) binding.element.setAttribute(name, String(attributes[name]));
      projectAccessibleLabel(binding.element, carouselLabels, () =>
        this.#options.getIndicatorLabel !== undefined || !binding.element.textContent?.trim()
          ? getCarouselIndicatorLabel(id, index, count, this.#options.getIndicatorLabel)
          : undefined);
      binding.element.tabIndex = attributes['tabindex'] as number;
    }
    const wrap = this.#options.policies?.wrap, disabled = this.#options.disabled === true;
    const previous = this.#options.previousButton, next = this.#options.nextButton;
    setDisabled(previous, getCarouselControlAttributes({ control: 'previous', index: position.index, count, disabled, ...(wrap === undefined ? {} : { wrap }) }));
    setDisabled(next, getCarouselControlAttributes({ control: 'next', index: position.index, count, disabled, ...(wrap === undefined ? {} : { wrap }) }));
    if (previous) projectAccessibleLabel(previous, carouselLabels, () =>
      previous.textContent?.trim() ? undefined : getCarouselControlLabel('previous', state.paused));
    if (next) projectAccessibleLabel(next, carouselLabels, () =>
      next.textContent?.trim() ? undefined : getCarouselControlLabel('next', state.paused));
    if (this.#options.pauseButton !== undefined) {
      const pause = this.#options.pauseButton;
      pause.setAttribute('aria-pressed', String(getCarouselPauseAttributes({ paused: state.paused })['aria-pressed']));
      projectAccessibleLabel(pause, carouselLabels, () =>
        this.#options.getPauseLabel !== undefined || !pause.textContent?.trim()
          ? getCarouselControlLabel('pause', state.paused, this.#options.getPauseLabel) : undefined);
    }
  }


  #resetTimer(): void {
    this.#clearTimer();
    if (!this.#active || this.#autoplay === null || this.#slides.size < 2 || isCarouselRotationPaused(this.getSnapshot().state)) return;
    this.#timer = this.#autoplay.scheduler.schedule(() => {
      this.#timer = noCarouselTimer;
      if (!this.#active) return;
      this.handleEvent('next');
    }, this.#autoplay.delayMs);
  }

  #clearTimer(): void {
    if (this.#timer === noCarouselTimer || this.#autoplay === null) return;
    this.#autoplay.scheduler.cancel(this.#timer);
    this.#timer = noCarouselTimer;
  }
}

let nextCarouselID = 1;
const noCarouselTimer = Symbol('no-carousel-timer');

function normalizeAutoplay<ID extends StableID>(options: CarouselOptions<ID>): Result<NormalizedAutoplay | null> {
  if (options.autoplay === undefined || options.autoplay === false) return { ok: true, value: null };
  const config = options.autoplay === true ? {} : options.autoplay;
  const delayMs = config.delayMs ?? 5000;
  if (!Number.isFinite(delayMs) || delayMs <= 0) {
    return { ok: false, error: { class: 'construction', code: 'carousel-autoplay-delay-invalid', message: 'Carousel autoplay delay must be a positive finite number.' } };
  }
  const timerHost = options.root.ownerDocument?.defaultView ?? globalThis;
  const scheduler = config.scheduler ?? {
    schedule: (callback: () => void, delay: number): unknown => timerHost.setTimeout(callback, delay),
    cancel: (token: unknown): void => { timerHost.clearTimeout(token as number); },
  };
  return {
    ok: true,
    value: {
      delayMs,
      pauseOnHover: config.pauseOnHover ?? true,
      pauseOnFocus: config.pauseOnFocus ?? true,
      stopOnInteraction: config.stopOnInteraction ?? true,
      scheduler,
    },
  };
}

function isMovementEvent<ID extends StableID>(event: CarouselEvent<ID>): boolean {
  return event === 'next' || event === 'previous' || event === 'first' || event === 'last' || typeof event === 'object' && event.type === 'focus';
}

const carouselLabels = /* @__PURE__ */ new WeakMap<HTMLElement, string>();

function setDisabled(element: HTMLElement | undefined, attributes: Readonly<Record<string, string | number | undefined>>): void {
  if (element === undefined) return;
  const disabled = attributes['aria-disabled'] === 'true';
  element.setAttribute('aria-disabled', String(disabled));
  if ('disabled' in element) (element as HTMLButtonElement).disabled = disabled;
}
