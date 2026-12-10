import { createFacadeConnection, createSemanticController, type FacadeConnection, type SemanticController } from '@sectile/core/adapter-runtime';
import { unwrap } from '@sectile/core/result';
import type { Result, SectileError, StableID } from '@sectile/core';
import { tryCreateInteractionState, requireInteraction, type InteractionState } from '@sectile/core/interaction';
import {
  DEFAULT_LISTBOX_SELECTION_MODE,
  applyListboxEvent,
  tryCreateListboxState,
  findListboxTypeaheadMatch,
  type ListboxCommand,
  type ListboxEvent,
  type ListboxPolicies,
  type ListboxSelectionMode,
  type ListboxState,
  type ListboxStateInput,
} from '@sectile/core/listbox';
import { tryCreateSequence, type Sequence } from '@sectile/core/sequence';
import { rejectRevisionInput, type RevisionResult, type RevisionSnapshot } from '@sectile/core/revision';
import { findDelegatedStableID } from './identity/delegated-event.js';
import { stableIDElementToken, stableIDToken } from './identity.js';
import { createDisabledItems } from './choice/disabled-items.js';
import { setInteractionAttributes } from './interaction/interaction.attributes.js';
import { horizontalArrow, printableKey, repeatedTypeahead, type ReadingDirection } from './interaction/keyboard.js';

export { DEFAULT_LISTBOX_SELECTION_MODE } from '@sectile/core/listbox';

export interface KeyboardInput {
  readonly key: string;
  readonly altKey?: boolean;
  readonly ctrlKey?: boolean;
  readonly metaKey?: boolean;
}

export type ListboxEffect<ID extends StableID = StableID> =
  | { readonly type: 'set-active-descendant'; readonly id: ID }
  | { readonly type: 'dispatch-activation'; readonly id: ID };

export interface ListboxValueChangeDetails<ID extends StableID = StableID> {
  readonly value: readonly ID[];
  readonly previousValue: readonly ID[];
}

export interface ListboxHighlightChangeDetails<ID extends StableID = StableID> {
  readonly value: ID | null;
  readonly previousValue: ID | null;
}

export interface ListboxControllerOptions<ID extends StableID = StableID> {
  readonly domain: Sequence<ID>;
  readonly policies?: ListboxPolicies<ID>;
  readonly selectionMode?: ListboxSelectionMode;
  readonly orientation?: 'horizontal' | 'vertical';
  readonly direction?: ReadingDirection;
  readonly activationMode?: 'activate' | 'toggle';
  readonly clearOnEscape?: boolean;
  readonly disabledItems?: readonly ID[];
  readonly disabled?: boolean;
  readonly readOnly?: boolean;
  readonly typeahead?: ListboxTypeaheadOptions<ID>;
  readonly value?: readonly ID[];
  readonly defaultValue?: readonly ID[];
  readonly highlightedValue?: ID | null;
  readonly defaultHighlightedValue?: ID | null;
  readonly onValueChange?: (change: ListboxValueChangeDetails<ID>) => void;
  readonly onHighlightedValueChange?: (change: ListboxHighlightChangeDetails<ID>) => void;
}

export type ListboxControllerValueChangeHandler<ID extends StableID = StableID> = NonNullable<ListboxControllerOptions<ID>['onValueChange']>;
export type ListboxControllerHighlightedValueChangeHandler<ID extends StableID = StableID> = NonNullable<ListboxControllerOptions<ID>['onHighlightedValueChange']>;

export type ListboxItemsControllerOptions<ID extends StableID = StableID> =
  Omit<ListboxControllerOptions<ID>, 'domain'> & { readonly items: readonly ID[] };

export interface ListboxTypeaheadOptions<ID extends StableID = StableID> {
  readonly textValue: (id: ID) => string;
  readonly normalize?: (text: string) => string;
  readonly timeoutMs?: number;
  readonly now?: () => number;
}

export type ListboxTypeaheadTextValueResolver<ID extends StableID = StableID> = NonNullable<ListboxTypeaheadOptions<ID>['textValue']>;
export type ListboxTypeaheadNormalizer<ID extends StableID = StableID> = NonNullable<ListboxTypeaheadOptions<ID>['normalize']>;
export type ListboxTypeaheadClock<ID extends StableID = StableID> = NonNullable<ListboxTypeaheadOptions<ID>['now']>;

export interface ListboxControlledValues<ID extends StableID = StableID> {
  readonly value?: readonly ID[];
  readonly highlightedValue?: ID | null;
}

export interface ListboxController<ID extends StableID = StableID> {
  getSnapshot(): RevisionSnapshot<ListboxState<ID>>;
  syncControlledValues(
    values: ListboxControlledValues<ID>,
  ): Result<RevisionSnapshot<ListboxState<ID>>>;
  handleKeyboardInput(
    input: KeyboardInput,
    expectedRevision?: number,
  ): RevisionResult<ListboxState<ID>, ListboxEffect<ID>>;
  handleEvent(
    event: ListboxEvent<ID>,
    expectedRevision?: number,
  ): RevisionResult<ListboxState<ID>, ListboxEffect<ID>>;
}

export interface ListboxTransitionDetails<ID extends StableID = StableID> {
  readonly event: ListboxEvent<ID> | { readonly type: 'typeahead'; readonly query: string };
  readonly result: RevisionResult<ListboxState<ID>, ListboxEffect<ID>>;
}

export interface ListboxConnectionOptions<ID extends StableID = StableID> {
  readonly controller: ListboxController<ID>;
  readonly root: HTMLElement;
  readonly selectionMode?: ListboxSelectionMode;
  readonly orientation?: 'horizontal' | 'vertical';
  readonly direction?: ReadingDirection;
  readonly activationMode?: 'activate' | 'toggle';
  readonly disabledItems?: readonly ID[];
  readonly disabled?: boolean;
  readonly readOnly?: boolean;
  readonly typeahead?: ListboxTypeaheadOptions<ID>;
  readonly label?: string;
  readonly onActivate?: (id: ID) => void;
  readonly onTransition?: (details: ListboxTransitionDetails<ID>) => void;
  readonly onUpdate?: () => void;
}

export type ListboxConnectionActivateHandler<ID extends StableID = StableID> = NonNullable<ListboxConnectionOptions<ID>['onActivate']>;
export type ListboxConnectionTransitionHandler<ID extends StableID = StableID> = NonNullable<ListboxConnectionOptions<ID>['onTransition']>;
export type ListboxConnectionUpdateHandler<ID extends StableID = StableID> = NonNullable<ListboxConnectionOptions<ID>['onUpdate']>;

export interface ListboxItemAttributes<ID extends StableID = StableID> {
  readonly id: ID;
  readonly disabled?: boolean;
}

export interface ListboxRootAttributesOptions {
  readonly selectionMode?: ListboxSelectionMode;
  readonly orientation?: 'horizontal' | 'vertical';
  readonly direction?: ReadingDirection;
  readonly label?: string;
  readonly disabled?: boolean;
  readonly readOnly?: boolean;
  readonly activeDescendantID?: string;
}

export interface ListboxItemAttributesOptions {
  readonly disabled?: boolean;
  readonly elementID?: string;
}

export interface ListboxAttributeState<ID extends StableID = StableID> {
  readonly cursor: { readonly current: ID | null };
  readonly selection: { has(id: ID): boolean };
}

export interface ListboxConnection<ID extends StableID = StableID> {
  getSnapshot(): RevisionSnapshot<ListboxState<ID>>;
  syncControlledValues(
    values: ListboxControlledValues<ID>,
  ): Result<RevisionSnapshot<ListboxState<ID>>>;
  setListboxAttributes(label?: string): void;
  setItemAttributes(element: HTMLElement, attributes: ListboxItemAttributes<ID>): void;
  handleEvent(event: ListboxEvent<ID>): boolean;
  handleKeyboardEvent(event: KeyboardEvent): boolean;
  focusCurrent(): void;
  disconnect(): void;
}

export type ListboxOptions<ID extends StableID = StableID> =
  Omit<ListboxControllerOptions<ID>, 'domain'>
  & Omit<ListboxConnectionOptions<ID>, 'controller'>
  & { readonly items: readonly ID[] };

export function createListboxController<ID extends StableID>(
  options: ListboxControllerOptions<ID>,
): Result<ListboxController<ID>> {
  return createListboxControllerWithPublisher(options);
}

function createListboxControllerWithPublisher<ID extends StableID>(
  options: ListboxControllerOptions<ID>,
  publishEffect?: (effect: ListboxEffect<ID>) => void,
): Result<ListboxController<ID>> {
  const policies = listboxPolicies(options);
  if (!policies.ok) return policies;
  const interaction = tryCreateInteractionState(options);
  if (!interaction.ok) return interaction;
  const initial = tryCreateListboxState(options.domain, {
    selected: options.value ?? options.defaultValue ?? [],
    current: options.highlightedValue !== undefined
      ? options.highlightedValue
      : options.defaultHighlightedValue ?? null,
  }, options.selectionMode ?? options.policies?.selectionMode ?? DEFAULT_LISTBOX_SELECTION_MODE);
  if (!initial.ok) return initial;
  const valueControlled = options.value !== undefined;
  const highlightControlled = options.highlightedValue !== undefined;
  const selectionMode = policies.value.selectionMode ?? DEFAULT_LISTBOX_SELECTION_MODE;
  const runtime = createSemanticController<ListboxState<ID>, ListboxEvent<ID>, ListboxCommand<ID>, ListboxEffect<ID>>({
    initial,
    reducer: (state, event) => applyListboxEvent(options.domain, state, event, policies.value),
    reconcile: (previous, proposed) => controlledState(
      options.domain,
      previous,
      proposed,
      valueControlled,
      highlightControlled,
      selectionMode,
    ),
    notify: listboxNotifiers(options),
    toEffect: toListboxEffect,
    publishEffect: publishEffect!,
    interaction: interaction.value,
    interactionIntent: listboxIntent,
  });
  return runtime.ok
    ? { ok: true, value: new DOMListboxController(options, policies.value, interaction.value, runtime.value) }
    : runtime;
}

export function createListboxControllerFromItems<ID extends StableID>(
  options: ListboxItemsControllerOptions<ID>,
): Result<ListboxController<ID>> {
  const domain = tryCreateSequence(options.items);
  return domain.ok ? createListboxController({ ...options, domain: domain.value }) : domain;
}

export function getListboxRootAttributes(
  options: ListboxRootAttributesOptions = {},
): Readonly<Record<string, string | number | undefined>> {
  return Object.freeze({
    role: 'listbox',
    tabindex: options.disabled === true ? -1 : 0,
    'aria-activedescendant': options.activeDescendantID,
    'aria-orientation': options.orientation ?? 'vertical',
    dir: options.direction,
    'aria-multiselectable': options.selectionMode === 'multiple' ? 'true' : undefined,
    ...(options.label === undefined ? {} : { 'aria-label': options.label }),
    'data-scope': 'listbox',
    'data-part': 'root',
    'data-disabled': options.disabled === true ? '' : undefined,
    'data-readonly': options.readOnly === true ? '' : undefined,
  });
}

export function getListboxItemAttributes<ID extends StableID>(
  state: ListboxAttributeState<ID>,
  attributes: ListboxItemAttributes<ID>,
  options: ListboxItemAttributesOptions = {},
): Readonly<Record<string, string | number | undefined>> {
  const disabled = options.disabled === true || attributes.disabled === true;
  const selected = state.selection.has(attributes.id);
  return Object.freeze({
    id: options.elementID,
    role: 'option',
    tabindex: -1,
    'aria-selected': String(selected),
    'aria-disabled': disabled ? 'true' : undefined,
    'data-listbox-id': stableIDToken(attributes.id),
    'data-scope': 'listbox',
    'data-part': 'item',
    'data-state': selected ? 'checked' : 'unchecked',
    'data-highlighted': state.cursor.current === attributes.id ? '' : undefined,
    'data-disabled': disabled ? '' : undefined,
  });
}

export function createListbox<ID extends StableID>(
  options: ListboxOptions<ID>,
): FacadeConnection<ListboxConnection<ID>> {
  return unwrap(tryCreateListbox(options));
}

export function tryCreateListbox<ID extends StableID>(
  options: ListboxOptions<ID>,
): Result<FacadeConnection<ListboxConnection<ID>>> {
  return createFacadeConnection(options, tryCreateListboxConnection);
}

function tryCreateListboxConnection<ID extends StableID>(
  options: ListboxOptions<ID>,
): Result<ListboxConnection<ID>> {
  const domain = tryCreateSequence(options.items);
  if (!domain.ok) return domain;
  let connection: DOMListboxConnection<ID>;
  const controller = createListboxControllerWithPublisher(
    { ...options, domain: domain.value },
    (effect) => connection.publishEffect(effect),
  );
  if (!controller.ok) return controller;
  connection = new DOMListboxConnection({
    ...options,
    selectionMode: options.selectionMode ?? options.policies?.selectionMode ?? DEFAULT_LISTBOX_SELECTION_MODE,
    controller: controller.value,
  }, true);
  return { ok: true, value: connection };
}

export function connectListbox<ID extends StableID>(
  options: ListboxConnectionOptions<ID>,
): ListboxConnection<ID> {
  return new DOMListboxConnection(options);
}

export function toListboxEvent<ID extends StableID = StableID>(
  input: KeyboardInput,
  orientation: 'horizontal' | 'vertical' = 'vertical',
  direction: ReadingDirection = 'ltr',
): ListboxEvent<ID> | null {
  if (input.altKey === true || input.ctrlKey === true || input.metaKey === true) return null;
  if (input.key === 'Home') return 'first';
  if (input.key === 'End') return 'last';
  if (orientation === 'vertical' && input.key === 'ArrowDown') return 'next';
  if (orientation === 'vertical' && input.key === 'ArrowUp') return 'previous';
  if (orientation === 'horizontal') {
    const horizontal = horizontalArrow(input.key, direction);
    if (horizontal !== null) return horizontal;
  }
  if (input.key === ' ') return 'toggle';
  if (input.key === 'Enter') return 'activate';
  if (input.key === 'Escape') return 'clear';
  return null;
}

export function toListboxEffect<ID extends StableID>(
  command: ListboxCommand<ID>,
): ListboxEffect<ID> {
  return Object.freeze(command.type === 'focus'
    ? { type: 'set-active-descendant', id: command.id }
    : { type: 'dispatch-activation', id: command.id });
}

class DOMListboxConnection<ID extends StableID> implements ListboxConnection<ID> {
  readonly #controller: ListboxController<ID>;
  readonly #root: HTMLElement;
  readonly #onActivate: ((id: ID) => void) | undefined;
  readonly #onTransition: ((details: ListboxTransitionDetails<ID>) => void) | undefined;
  readonly #onUpdate: (() => void) | undefined;
  readonly #selectionMode: ListboxSelectionMode;
  readonly #orientation: 'horizontal' | 'vertical';
  readonly #direction: ReadingDirection;
  readonly #activationMode: 'activate' | 'toggle';
  readonly #disabledItems: ReadonlySet<ID>;
  readonly #typeaheadEnabled: boolean;
  readonly #disabled: boolean;
  readonly #effectsPublished: boolean;
  readonly #baseID: string;
  readonly #itemIDs = new Map<ID, string>();
  readonly #handleKeydown: (event: KeyboardEvent) => void;
  readonly #handleClick: (event: MouseEvent) => void;
  #label: string | undefined;
  #originalLabel: string | null = null;
  #active = true;

  public constructor(options: ListboxConnectionOptions<ID>, effectsPublished = false) {
    this.#controller = options.controller;
    this.#root = options.root;
    this.#onActivate = options.onActivate;
    this.#onTransition = options.onTransition;
    this.#onUpdate = options.onUpdate;
    this.#selectionMode = options.selectionMode ?? DEFAULT_LISTBOX_SELECTION_MODE;
    this.#orientation = options.orientation ?? 'vertical';
    this.#direction = options.direction ?? 'ltr';
    this.#activationMode = options.activationMode ?? 'activate';
    this.#disabledItems = new Set(options.disabledItems ?? []);
    this.#typeaheadEnabled = options.typeahead !== undefined;
    this.#disabled = options.disabled ?? false;
    this.#effectsPublished = effectsPublished;
    this.#baseID = options.root.id || `sectile-listbox-${nextListboxID++}`;
    if (!options.root.id) options.root.id = this.#baseID;
    this.#handleKeydown = (event): void => {
      if (this.handleKeyboardEvent(event)) event.preventDefault();
    };
    this.#handleClick = (event): void => {
      const id = findDelegatedStableID(event.target, this.#root, 'listboxId') as ID | null;
      if (id === null || this.#disabledItems.has(id)) return;
      this.handleEvent(this.#selectionMode === 'multiple' || this.#activationMode === 'toggle'
        ? { type: 'toggle', id }
        : { type: 'activate', id });
    };
    this.#root.addEventListener('keydown', this.#handleKeydown);
    this.#root.addEventListener('click', this.#handleClick);
    setInteractionAttributes(this.#root, options, false, true);
    this.setListboxAttributes(options.label);
  }

  public getSnapshot(): RevisionSnapshot<ListboxState<ID>> {
    return this.#controller.getSnapshot();
  }

  public syncControlledValues(
    values: ListboxControlledValues<ID>,
  ): Result<RevisionSnapshot<ListboxState<ID>>> {
    const result = this.#controller.syncControlledValues(values);
    if (result.ok) {
      this.#onUpdate?.();
      this.focusCurrent();
    }
    return result;
  }

  public setListboxAttributes(label?: string): void {
    const current = this.#controller.getSnapshot().state.cursor.current;
    applyAttributes(this.#root, getListboxRootAttributes({
      selectionMode: this.#selectionMode,
      orientation: this.#orientation,
      direction: this.#direction,
      disabled: this.#disabled,
      ...(current === null || this.#itemIDs.get(current) === undefined
        ? {}
        : { activeDescendantID: this.#itemIDs.get(current) as string }),
    }));
    this.#setLabel(label);
  }

  public setItemAttributes(
    element: HTMLElement,
    attributes: ListboxItemAttributes<ID>,
  ): void {
    const state = this.#controller.getSnapshot().state;
    const elementID = element.id || `${this.#baseID}-option-${stableIDElementToken(attributes.id)}`;
    element.id = elementID;
    this.#itemIDs.set(attributes.id, elementID);
    element.dataset['listboxId'] = stableIDToken(attributes.id);
    const disabled = attributes.disabled === true || this.#disabledItems.has(attributes.id);
    applyAttributes(element, getListboxItemAttributes(state, attributes, { disabled, elementID }));
    if (state.cursor.current === attributes.id) {
      applyAttributes(this.#root, { 'aria-activedescendant': elementID });
    }
  }

  public handleKeyboardEvent(event: KeyboardEvent): boolean {
    if (event.defaultPrevented) return false;
    const semanticEvent = toListboxEvent<ID>(event, this.#orientation, this.#direction);
    if (semanticEvent === 'clear' && this.#controller.getSnapshot().state.selection.selected.length === 0) return false;
    const query = printableKey(event);
    if (semanticEvent === null && (query === null || !this.#typeaheadEnabled)) return false;
    const previousRevision = this.#controller.getSnapshot().revision;
    let result: RevisionResult<ListboxState<ID>, ListboxEffect<ID>>;
    try {
      result = this.#controller.handleKeyboardInput(event);
    } catch (error) {
      this.#completeCommittedThrow(previousRevision, error);
    }
    const transitionEvent: ListboxTransitionDetails<ID>['event'] = semanticEvent
      ?? { type: 'typeahead', query: query as string };
    this.#completePublication(transitionEvent, result);
    return result.ok;
  }

  public handleEvent(event: ListboxEvent<ID>): boolean {
    const previousRevision = this.#controller.getSnapshot().revision;
    let result: RevisionResult<ListboxState<ID>, ListboxEffect<ID>>;
    try {
      result = this.#controller.handleEvent(event);
    } catch (error) {
      this.#completeCommittedThrow(previousRevision, error);
    }
    this.#completePublication(event, result);
    return result.ok;
  }

  public publishEffect(effect: ListboxEffect<ID>): void {
    if (effect.type === 'dispatch-activation') {
      this.#onActivate?.(effect.id);
    } else {
      applyAttributes(this.#root, { 'aria-activedescendant': this.#itemIDs.get(effect.id) });
    }
  }

  public focusCurrent(): void {
    queueMicrotask((): void => {
      if (!this.#active) return;
      const current = this.#controller.getSnapshot().state.cursor.current;
      const activeDescendantID = current === null ? undefined : this.#itemIDs.get(current);
      applyAttributes(this.#root, { 'aria-activedescendant': activeDescendantID });
      this.#root.focus();
    });
  }

  public disconnect(): void {
    this.#active = false;
    this.#root.removeEventListener('keydown', this.#handleKeydown);
    this.#root.removeEventListener('click', this.#handleClick);
    this.#itemIDs.clear();
    this.#setLabel(undefined);
  }

  #setLabel(label: string | undefined): void {
    const previous = this.#label;
    if (label === undefined && previous === undefined) return;
    const current = this.#root.getAttribute('aria-label');
    this.#label = label;
    if (label === undefined && current !== previous) return;
    if (current !== previous) this.#originalLabel = current;
    const next = label ?? this.#originalLabel;
    if (next === current) return;
    if (next === null) this.#root.removeAttribute('aria-label');
    else this.#root.setAttribute('aria-label', next);
  }

  #completePublication(
    event: ListboxTransitionDetails<ID>['event'],
    result: RevisionResult<ListboxState<ID>, ListboxEffect<ID>>,
  ): void {
    let failure: readonly [unknown] | undefined;
    if (result.ok && !this.#effectsPublished) {
      for (const effect of result.commands) {
        try { this.publishEffect(effect); }
        catch (error) { failure ??= [error]; }
      }
    }
    if (result.ok) this.focusCurrent();
    try { this.#onTransition?.(Object.freeze({ event, result })); }
    catch (error) { failure ??= [error]; }
    if (result.ok) {
      try { this.#onUpdate?.(); }
      catch (error) { failure ??= [error]; }
    }
    if (failure) throw failure[0];
  }

  #completeCommittedThrow(previousRevision: number, error: unknown): never {
    if (this.#controller.getSnapshot().revision !== previousRevision) {
      this.focusCurrent();
      try { this.#onUpdate?.(); }
      catch { /* Preserve the first publication error. */ }
    }
    throw error;
  }
}

let nextListboxID = 0;

function applyAttributes(
  element: HTMLElement,
  attributes: Readonly<Record<string, string | number | undefined>>,
): void {
  for (const [name, value] of Object.entries(attributes)) {
    if (name === 'tabindex') {
      element.tabIndex = Number(value ?? -1);
      continue;
    }
    if (value === undefined) element.removeAttribute(name);
    else element.setAttribute(name, String(value));
  }
}

class DOMListboxController<ID extends StableID> implements ListboxController<ID> {
  readonly #domain: Sequence<ID>;
  readonly #policies: ListboxPolicies<ID>;
  readonly #interaction: InteractionState;
  readonly #selectionMode: ListboxSelectionMode;
  readonly #orientation: 'horizontal' | 'vertical';
  readonly #direction: ReadingDirection;
  readonly #activationMode: 'activate' | 'toggle';
  readonly #clearOnEscape: boolean;
  readonly #typeahead: ListboxTypeaheadOptions<ID> | undefined;
  readonly #valueControlled: boolean;
  readonly #highlightControlled: boolean;
  readonly #runtime: SemanticController<ListboxState<ID>, ListboxEvent<ID>, ListboxEffect<ID>>;
  #typeaheadBuffer = '';
  #lastTypeaheadAt = Number.NEGATIVE_INFINITY;

  public constructor(
    options: ListboxControllerOptions<ID>,
    policies: ListboxPolicies<ID>,
    interaction: InteractionState,
    runtime: SemanticController<ListboxState<ID>, ListboxEvent<ID>, ListboxEffect<ID>>,
  ) {
    this.#domain = options.domain;
    this.#policies = policies;
    this.#interaction = interaction;
    this.#selectionMode = policies.selectionMode ?? DEFAULT_LISTBOX_SELECTION_MODE;
    this.#orientation = options.orientation ?? 'vertical';
    this.#direction = options.direction ?? 'ltr';
    this.#activationMode = options.activationMode ?? 'activate';
    this.#clearOnEscape = options.clearOnEscape ?? true;
    this.#typeahead = options.typeahead;
    this.#valueControlled = options.value !== undefined;
    this.#highlightControlled = options.highlightedValue !== undefined;
    this.#runtime = runtime;
  }

  public getSnapshot(): RevisionSnapshot<ListboxState<ID>> {
    return this.#runtime.getSnapshot();
  }

  public syncControlledValues(
    values: ListboxControlledValues<ID>,
  ): Result<RevisionSnapshot<ListboxState<ID>>> {
    if (!this.#valueControlled && !this.#highlightControlled) {
      return {
        ok: false,
        error: {
          class: 'construction',
          code: 'uncontrolled-controller-sync',
          message: 'An uncontrolled listbox controller has no external values to synchronize.',
        },
      };
    }
    const inputError = controlledInputError(
      this.#valueControlled,
      this.#highlightControlled,
      values,
    );
    if (inputError !== null) return { ok: false, error: inputError };
    const state = tryCreateListboxState<ID>(this.#domain, {
      selected: this.#valueControlled
        ? (values.value as readonly ID[])
        : this.#runtime.getSnapshot().state.selection.selected,
      anchor: this.#runtime.getSnapshot().state.selection.anchor,
      current: this.#highlightControlled
        ? (values.highlightedValue as ID | null)
        : this.#runtime.getSnapshot().state.cursor.current,
    }, this.#selectionMode);
    return this.#runtime.replace(state);
  }

  public handleKeyboardInput(
    input: KeyboardInput,
    expectedRevision = this.#runtime.getSnapshot().revision,
  ): RevisionResult<ListboxState<ID>, ListboxEffect<ID>> {
    const permitted = requireInteraction(this.#interaction, 'navigate');
    if (!permitted.ok) return rejectRevisionInput(this.#runtime.getSnapshot(), permitted.error);
    const mapped = toListboxEvent<ID>(input, this.#orientation, this.#direction);
    const event = mapped === 'activate' && this.#activationMode === 'toggle'
      ? 'toggle'
      : mapped === 'clear' && !this.#clearOnEscape ? null : mapped;
    if (event !== null) return this.handleEvent(event, expectedRevision);
    const queryPart = printableKey(input);
    if (queryPart === null || this.#typeahead === undefined) {
      return rejectRevisionInput(this.#runtime.getSnapshot(), {
        class: 'transition-rejection',
        code: 'unsupported-dom-key',
        message: 'DOM keyboard input does not map to a listbox semantic event.',
        details: { key: input.key },
      });
    }
    const now = this.#typeahead.now?.() ?? Date.now();
    const timeoutMs = this.#typeahead.timeoutMs ?? 500;
    if (!Number.isFinite(timeoutMs) || timeoutMs < 0) {
      return rejectRevisionInput(this.#runtime.getSnapshot(), {
        class: 'transition-rejection',
        code: 'invalid-typeahead-timeout',
        message: 'Listbox typeahead timeout must be a non-negative finite number.',
      });
    }
    const buffer = now - this.#lastTypeaheadAt > timeoutMs
      ? queryPart
      : repeatedTypeahead(this.#typeaheadBuffer, queryPart);
    const match = findListboxTypeaheadMatch(this.#domain, this.#runtime.getSnapshot().state.cursor.current, buffer, {
      textValue: this.#typeahead.textValue,
      ...(this.#typeahead.normalize === undefined ? {} : { normalize: this.#typeahead.normalize }),
      ...(this.#policies.eligible === undefined ? {} : { eligible: this.#policies.eligible }),
      ...(this.#policies.maxScan === undefined ? {} : { maxScan: this.#policies.maxScan }),
    });
    this.#typeaheadBuffer = buffer;
    this.#lastTypeaheadAt = now;
    if (!match.ok) return rejectRevisionInput(this.#runtime.getSnapshot(), match.error);
    if (match.value === null) {
      return rejectRevisionInput(this.#runtime.getSnapshot(), {
        class: 'transition-rejection',
        code: 'typeahead-no-match',
        message: 'Listbox typeahead did not match an eligible item.',
        details: { query: buffer },
      });
    }
    return this.handleEvent({ type: 'focus', id: match.value }, expectedRevision);
  }

  public handleEvent(
    event: ListboxEvent<ID>,
    expectedRevision = this.#runtime.getSnapshot().revision,
  ): RevisionResult<ListboxState<ID>, ListboxEffect<ID>> {
    return this.#runtime.handle(event, expectedRevision);
  }
}

function listboxNotifiers<ID extends StableID>(
  options: ListboxControllerOptions<ID>,
): readonly ((previous: ListboxState<ID>, proposed: ListboxState<ID>) => void)[] {
  return Object.freeze([
    (previous, proposed) => {
      if (!sameIDs(previous.selection.selected, proposed.selection.selected)) {
        options.onValueChange?.(Object.freeze({
          value: proposed.selection.selected,
          previousValue: previous.selection.selected,
        }));
      }
    },
    (previous, proposed) => {
      if (previous.cursor.current !== proposed.cursor.current) {
        options.onHighlightedValueChange?.(Object.freeze({
          value: proposed.cursor.current,
          previousValue: previous.cursor.current,
        }));
      }
    },
  ]);
}


function controlledState<ID extends StableID>(
  domain: Sequence<ID>,
  previous: ListboxState<ID>,
  proposed: ListboxState<ID>,
  valueControlled: boolean,
  highlightControlled: boolean,
  selectionMode: ListboxSelectionMode,
): Result<ListboxState<ID>> {
  const input: ListboxStateInput<ID> = {
    selected: valueControlled ? previous.selection.selected : proposed.selection.selected,
    anchor: proposed.selection.anchor,
    current: highlightControlled ? previous.cursor.current : proposed.cursor.current,
  };
  return tryCreateListboxState(domain, input, selectionMode);
}

function listboxPolicies<ID extends StableID>(
  options: ListboxControllerOptions<ID>,
): Result<ListboxPolicies<ID>> {
  const disabled = createDisabledItems(options.domain, options.disabledItems);
  if (!disabled.ok) return disabled;
  const eligible = options.policies?.eligible;
  return { ok: true, value: Object.freeze({
    ...options.policies,
    selectionFollowsFocus: options.readOnly ? false : options.policies?.selectionFollowsFocus ?? false,
    selectionMode: options.selectionMode ?? options.policies?.selectionMode ?? DEFAULT_LISTBOX_SELECTION_MODE,
    eligible: (id: ID) => !disabled.value.has(id) && (eligible?.(id) ?? true),
  }) };
}

function listboxIntent<ID extends StableID>(event: ListboxEvent<ID>): 'navigate' | 'mutate' {
  if (typeof event === 'object') return event.type === 'focus' ? 'navigate' : 'mutate';
  return event === 'next' || event === 'previous' || event === 'first' || event === 'last'
    ? 'navigate'
    : 'mutate';
}

function controlledInputError<ID extends StableID>(
  valueControlled: boolean,
  highlightControlled: boolean,
  values: ListboxControlledValues<ID>,
): SectileError | null {
  if (valueControlled !== (values.value !== undefined)) {
    return {
      class: 'construction',
      code: valueControlled ? 'controlled-value-required' : 'uncontrolled-value-update',
      message: valueControlled
        ? 'Controlled listbox selection sync requires value.'
        : 'Uncontrolled listbox selection cannot be synchronized externally.',
    };
  }
  if (highlightControlled !== (values.highlightedValue !== undefined)) {
    return {
      class: 'construction',
      code: highlightControlled
        ? 'controlled-highlighted-value-required'
        : 'uncontrolled-highlighted-value-update',
      message: highlightControlled
        ? 'Controlled listbox highlight sync requires highlightedValue.'
        : 'Uncontrolled listbox highlight cannot be synchronized externally.',
    };
  }
  return null;
}

function sameIDs<ID extends StableID>(left: readonly ID[], right: readonly ID[]): boolean {
  return left.length === right.length && left.every((id, index) => id === right[index]);
}
